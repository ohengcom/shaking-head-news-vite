/**
 * Lightweight, zero-storage in-memory sliding-window rate limiter and refresh
 * cooldown for Cloudflare Workers Free Plan.
 *
 * Uses Cloudflare's trusted `CF-Connecting-IP` header first (with rightmost
 * `X-Forwarded-For` fallback) so clients cannot spoof leading proxy headers.
 */

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

interface BucketEntry {
  timestamps: number[]
  windowMs: number
}

const MAX_RATE_LIMIT_KEYS = 4096
const MAX_COOLDOWN_KEYS = 128

const buckets = new Map<string, BucketEntry>()
const cooldowns = new Map<string, number>()

export function resetRateLimiters(): void {
  buckets.clear()
  cooldowns.clear()
}

export function getClientIpKey(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim()
  if (cfIp) {
    return cfIp.slice(0, 64)
  }

  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const hops = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
    const rightmost = hops[hops.length - 1]
    if (rightmost) {
      return rightmost.slice(0, 64)
    }
  }

  return 'unknown'
}

function pruneExpiredBuckets(now: number): void {
  for (const [key, entry] of buckets.entries()) {
    const cutoff = now - entry.windowMs
    const active = entry.timestamps.filter((ts) => ts > cutoff)
    if (active.length === 0) {
      buckets.delete(key)
    } else {
      entry.timestamps = active
    }
  }

  while (buckets.size >= MAX_RATE_LIMIT_KEYS) {
    const oldestKey = buckets.keys().next().value
    if (oldestKey === undefined) break
    buckets.delete(oldestKey)
  }
}

export function checkMemoryRateLimit(
  key: string,
  options: { limit: number; windowSeconds: number },
  now = Date.now()
): RateLimitResult {
  const windowMs = Math.max(1, options.windowSeconds) * 1000
  const cutoff = now - windowMs
  const existing = buckets.get(key)
  const active = existing ? existing.timestamps.filter((ts) => ts > cutoff) : []

  if (active.length >= options.limit) {
    buckets.set(key, { timestamps: active, windowMs })
    const oldest = active[0] ?? now
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
    return { allowed: false, remaining: 0, retryAfterSeconds }
  }

  if (buckets.size >= MAX_RATE_LIMIT_KEYS) {
    pruneExpiredBuckets(now)
  }

  active.push(now)
  buckets.set(key, { timestamps: active, windowMs })
  return {
    allowed: true,
    remaining: Math.max(0, options.limit - active.length),
    retryAfterSeconds: 0,
  }
}

export function tryConsumeRefreshCooldown(
  scope: string,
  cooldownMs: number,
  now = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const expiresAt = cooldowns.get(scope) ?? 0
  if (expiresAt > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((expiresAt - now) / 1000)),
    }
  }

  if (cooldowns.size >= MAX_COOLDOWN_KEYS) {
    for (const [k, exp] of cooldowns.entries()) {
      if (exp <= now) cooldowns.delete(k)
    }
  }

  cooldowns.set(scope, now + cooldownMs)
  return { allowed: true, retryAfterSeconds: 0 }
}
