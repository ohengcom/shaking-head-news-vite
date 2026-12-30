/**
 * SSRF-safe HTTPS fetch guard for Cloudflare Workers.
 *
 * Blocks loopback, private, and reserved IPv4/IPv6 ranges, embedded URL
 * credentials, non-standard ports, and local/internal hostnames before opening
 * any connection, and follows redirects manually so every hop is re-validated.
 */

const MAX_REDIRECT_HOPS = 2
const ALLOWED_HTTPS_PORTS = new Set(['', '443'])

export class UnsafeUrlError extends Error {
  readonly status: number

  constructor(message: string, status = 403) {
    super(message)
    this.name = 'UnsafeUrlError'
    this.status = status
  }
}

function parseIPv4(hostname: string): number[] | null {
  const parts = hostname.split('.')
  if (parts.length !== 4) return null

  const octets: number[] = []
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const value = Number.parseInt(part, 10)
    if (value > 255) return null
    octets.push(value)
  }

  return octets
}

function isPrivateIPv4(octets: number[]): boolean {
  const [a = 0, b = 0, c = 0] = octets

  return (
    a === 0 || // 0.0.0.0/8
    a === 10 || // 10.0.0.0/8
    a === 127 || // 127.0.0.0/8 loopback
    (a === 100 && b >= 64 && b <= 127) || // 100.64.0.0/10 CGNAT
    (a === 169 && b === 254) || // 169.254.0.0/16 link-local & cloud metadata
    (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12
    (a === 192 && b === 168) || // 192.168.0.0/16
    (a === 192 && b === 0 && (c === 0 || c === 2)) || // 192.0.0.0/24 + TEST-NET-1
    (a === 198 && (b === 18 || b === 19)) || // 198.18.0.0/15
    (a === 198 && b === 51 && c === 100) || // TEST-NET-2
    (a === 203 && b === 0 && c === 113) || // TEST-NET-3
    a >= 224 // multicast + reserved
  )
}

function expandIPv6(hostname: string): number[] | null {
  let raw = hostname.toLowerCase().split('%')[0] ?? ''
  if (!raw.includes(':')) return null

  const lastColon = raw.lastIndexOf(':')
  const tail = raw.slice(lastColon + 1)
  if (tail.includes('.')) {
    const ipv4 = parseIPv4(tail)
    if (!ipv4) return null
    const hi = ((ipv4[0] << 8) | ipv4[1]).toString(16)
    const lo = ((ipv4[2] << 8) | ipv4[3]).toString(16)
    raw = `${raw.slice(0, lastColon + 1)}${hi}:${lo}`
  }

  const halves = raw.split('::')
  if (halves.length > 2) return null

  const parseGroups = (segment: string): number[] | null => {
    if (segment === '') return []
    const groups: number[] = []
    for (const piece of segment.split(':')) {
      if (!/^[0-9a-f]{1,4}$/.test(piece)) return null
      groups.push(Number.parseInt(piece, 16))
    }
    return groups
  }

  const left = parseGroups(halves[0] ?? '')
  const right = halves.length === 2 ? parseGroups(halves[1]) : []
  if (left === null || right === null) return null
  if (halves.length === 1 && left.length !== 8) return null

  const missing = 8 - left.length - right.length
  if (missing < 0) return null

  const groups = [...left]
  if (halves.length === 2) {
    groups.push(...Array.from({ length: missing }, () => 0), ...right)
  }

  return groups.length === 8 ? groups : null
}

function extractEmbeddedIPv4(highGroup: number, lowGroup: number): number[] {
  return [(highGroup >> 8) & 0xff, highGroup & 0xff, (lowGroup >> 8) & 0xff, lowGroup & 0xff]
}

function isPrivateIPv6(groups: number[]): boolean {
  const first = groups[0] ?? 0
  const second = groups[1] ?? 0

  if (groups.every((group) => group === 0)) return true // ::
  if (groups.slice(0, 7).every((group) => group === 0) && groups[7] === 1) return true // ::1

  // IPv4-compatible (::/96)
  if (groups.slice(0, 6).every((group) => group === 0)) {
    return isPrivateIPv4(extractEmbeddedIPv4(groups[6] ?? 0, groups[7] ?? 0))
  }

  // IPv4-mapped (::ffff:0:0/96)
  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
    return isPrivateIPv4(extractEmbeddedIPv4(groups[6] ?? 0, groups[7] ?? 0))
  }

  // IPv4-translated SIIT (::ffff:0:0:0/96)
  if (groups.slice(0, 4).every((group) => group === 0) && groups[4] === 0xffff && groups[5] === 0) {
    return isPrivateIPv4(extractEmbeddedIPv4(groups[6] ?? 0, groups[7] ?? 0))
  }

  // NAT64 well-known prefix (64:ff9b::/96)
  if (first === 0x64 && second === 0xff9b && groups.slice(2, 6).every((group) => group === 0)) {
    return isPrivateIPv4(extractEmbeddedIPv4(groups[6] ?? 0, groups[7] ?? 0))
  }

  // 6to4 (2002::/16)
  if (first === 0x2002) {
    return isPrivateIPv4(extractEmbeddedIPv4(second, groups[2] ?? 0))
  }

  if (first === 0x0100 && groups.slice(1, 4).every((group) => group === 0)) return true // 100::/64
  if (first === 0x2001 && second === 0x0db8) return true // 2001:db8::/32
  if ((first & 0xfe00) === 0xfc00) return true // fc00::/7 ULA
  if ((first & 0xffc0) === 0xfe80) return true // fe80::/10 link-local
  if ((first & 0xffc0) === 0xfec0) return true // fec0::/10 deprecated site-local
  if ((first & 0xff00) === 0xff00) return true // ff00::/8 multicast

  return false
}

function isUnsafeHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.+$/, '')
  if (!normalized) return true

  if (
    normalized === 'localhost' ||
    normalized === 'metadata' ||
    normalized === 'metadata.goog' ||
    normalized === 'metadata.google.internal' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal')
  ) {
    return true
  }

  if (normalized.startsWith('[') && normalized.endsWith(']')) {
    const groups = expandIPv6(normalized.slice(1, -1))
    return groups === null ? true : isPrivateIPv6(groups)
  }

  const octets = parseIPv4(normalized)
  if (octets) return isPrivateIPv4(octets)

  if (normalized.includes(':')) {
    const groups = expandIPv6(normalized)
    return groups === null ? true : isPrivateIPv6(groups)
  }

  return false
}

export function assertSafeHttpsUrl(rawUrl: string): URL {
  let url: URL
  try {
    url = new URL(rawUrl.trim())
  } catch {
    throw new UnsafeUrlError(`Invalid URL: ${rawUrl}`, 400)
  }

  if (url.protocol !== 'https:') {
    throw new UnsafeUrlError(`Only HTTPS URLs are allowed: ${rawUrl}`, 400)
  }

  if (url.username || url.password) {
    throw new UnsafeUrlError(`Blocked URL with embedded credentials: ${rawUrl}`, 400)
  }

  if (!ALLOWED_HTTPS_PORTS.has(url.port)) {
    throw new UnsafeUrlError(`Blocked non-standard port: ${rawUrl}`, 400)
  }

  if (isUnsafeHostname(url.hostname)) {
    throw new UnsafeUrlError(`Blocked private or reserved host: ${rawUrl}`, 403)
  }

  return url
}

/**
 * Fetch an external HTTPS URL with per-hop SSRF validation.
 */
export async function safeFetchHttps(
  rawUrl: string,
  init?: RequestInit
): Promise<{ finalUrl: string; response: Response }> {
  let currentUrl = assertSafeHttpsUrl(rawUrl).toString()

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    const response = await fetch(currentUrl, { ...init, redirect: 'manual' })
    const location = response.headers.get('location')
    const isRedirect = response.status >= 300 && response.status < 400 && location !== null

    if (!isRedirect) {
      return { finalUrl: currentUrl, response }
    }

    await response.body?.cancel().catch(() => undefined)

    if (hop === MAX_REDIRECT_HOPS) {
      throw new UnsafeUrlError(`Too many redirects: ${rawUrl}`, 400)
    }

    currentUrl = assertSafeHttpsUrl(new URL(location, currentUrl).toString()).toString()
  }

  throw new UnsafeUrlError(`Too many redirects: ${rawUrl}`, 400)
}
