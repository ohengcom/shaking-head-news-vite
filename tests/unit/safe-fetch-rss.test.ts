import { afterEach, describe, expect, it, vi } from 'vitest'
import { decodeHtmlEntities, parseFeedXml, readBoundedBodyText } from '@/worker/rss'
import { UnsafeUrlError, assertSafeHttpsUrl, safeFetchHttps } from '@/worker/safe-fetch'

describe('safe-fetch SSRF protection', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const blockedUrls = [
    'http://feeds.bbci.co.uk/news/rss.xml',
    'https://feeds.bbci.co.uk:8443/news/rss.xml',
    'https://user:pass@feeds.bbci.co.uk/news/rss.xml',
    'https://localhost/feed.xml',
    'https://service.internal/feed.xml',
    'https://metadata.google.internal/computeMetadata/v1/',
    'https://127.0.0.1/feed.xml',
    'https://10.0.0.1/feed.xml',
    'https://169.254.169.254/latest/meta-data/',
    'https://172.16.0.1/feed.xml',
    'https://192.168.1.1/feed.xml',
    'https://[::1]/feed.xml',
    'https://[::ffff:127.0.0.1]/feed.xml',
    'https://[64:ff9b::169.254.169.254]/feed.xml',
    'https://[fc00::1]/feed.xml',
  ]

  it.each(blockedUrls)('blocks unsafe URL: %s', (url) => {
    expect(() => assertSafeHttpsUrl(url)).toThrow(UnsafeUrlError)
  })

  it('allows public HTTPS feed URLs on port 443', () => {
    expect(assertSafeHttpsUrl('https://feeds.bbci.co.uk/news/rss.xml').hostname).toBe(
      'feeds.bbci.co.uk'
    )
    expect(assertSafeHttpsUrl('https://feeds.npr.org:443/1001/rss.xml').hostname).toBe(
      'feeds.npr.org'
    )
  })

  it('rejects redirect hops pointing to cloud metadata IP', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'https://169.254.169.254/latest/meta-data/' },
      })
    )

    await expect(safeFetchHttps('https://feeds.bbci.co.uk/news/rss.xml')).rejects.toThrow(
      UnsafeUrlError
    )
  })
})

describe('RSS/Atom XML parser & bounded streaming reader', () => {
  it('parses RSS 2.0 and preserves code angle brackets while stripping HTML tags', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel><title>BBC News</title>
        <item>
          <title><![CDATA[TypeScript &amp; Array&lt;string&gt; update]]></title>
          <link>https://www.bbc.com/news/1</link>
          <description>&lt;p&gt;Hello &lt;strong&gt;world&lt;/strong&gt;&lt;/p&gt;</description>
          <pubDate>Wed, 30 Dec 2026 08:00:00 GMT</pubDate>
        </item>
      </channel></rss>`

    const parsed = parseFeedXml(xml, 'https://feeds.bbci.co.uk/news/rss.xml', 12)
    expect(parsed.feedTitle).toBe('BBC News')
    expect(parsed.items).toHaveLength(1)
    expect(parsed.items[0]?.title).toBe('TypeScript & Array<string> update')
    expect(parsed.items[0]?.description).toBe('Hello world')
    expect(parsed.items[0]?.pubDate).toBe('2026-12-30')
  })

  it('decodes HTML entities and strips script tags safely', () => {
    expect(decodeHtmlEntities('<script>alert(1)</script><p>Safe &amp; clean</p>')).toBe(
      'Safe & clean'
    )
  })

  it('rejects responses exceeding byte limit', async () => {
    const oversized = new Response('a'.repeat(1024), {
      headers: { 'content-length': '1024' },
    })
    await expect(readBoundedBodyText(oversized, 128)).rejects.toThrow('exceeded 128 bytes')
  })
})
