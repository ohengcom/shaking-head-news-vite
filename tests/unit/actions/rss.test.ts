import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  getRSSSources,
  addRSSSource,
  updateRSSSource,
  deleteRSSSource,
  reorderRSSSources,
  exportOPML,
  importOPML,
} from '@/lib/actions/rss'
import { mockRSSSources } from '@/tests/utils/test-utils'

// Mock dependencies
vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}))

vi.mock('@/lib/storage', () => ({
  getStorageItem: vi.fn(),
  getStorageItemStrict: vi.fn(),
  setStorageItem: vi.fn(),
  StorageKeys: {
    userRSSSources: (userId: string) => `user:${userId}:rss-sources`,
  },
}))

vi.mock('@/lib/rate-limit', () => ({
  rateLimitByUser: vi.fn().mockResolvedValue({
    success: true,
    remaining: 10,
    reset: Date.now() + 60000,
  }),
  rateLimitByAction: vi.fn().mockResolvedValue({
    success: true,
    remaining: 10,
    reset: Date.now() + 60000,
  }),
  RateLimitTiers: {
    STANDARD: { limit: 30, window: 60 },
    STRICT: { limit: 5, window: 900 },
  },
}))

vi.mock('@/lib/utils/error-handler', () => ({
  logError: vi.fn(),
  validateOrThrow: vi.fn((_schema, data) => data),
  APIError: class APIError extends Error {
    constructor(
      message: string,
      public statusCode = 500,
      public code?: string
    ) {
      super(message)
    }
  },
  AuthError: class AuthError extends Error {},
  ForbiddenError: class ForbiddenError extends Error {},
  NotFoundError: class NotFoundError extends Error {},
  ValidationError: class ValidationError extends Error {},
  RateLimitError: class RateLimitError extends Error {},
}))

vi.mock('@/lib/utils/input-validation', () => ({
  sanitizeUrl: vi.fn((url) => url),
  sanitizeString: vi.fn((str) => str),
  sanitizeObject: vi.fn((obj) => obj),
}))

vi.mock('@/lib/tier-server', () => ({
  getUserTier: vi.fn(),
}))

import { auth } from '@/lib/auth'
import { getStorageItemStrict, setStorageItem } from '@/lib/storage'
import { rateLimitByUser, rateLimitByAction } from '@/lib/rate-limit'
import { getUserTier } from '@/lib/tier-server'
import { validateOrThrow } from '@/lib/utils/error-handler'

// A real Response with a feed-ish body: the URL check now reads a bounded
// prefix of the document and rejects pages that are not RSS/Atom.
const FEED_XML =
  '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Feed</title><item><title>Item</title><link>https://example.com/a</link></item></channel></rss>'
const feedResponse = () =>
  new Response(FEED_XML, { status: 200, headers: { 'content-type': 'application/rss+xml' } })

// Mock global fetch
const mockFetch = vi.fn()
global.fetch = mockFetch as unknown as typeof fetch

// Mock crypto.randomUUID using vi.stubGlobal
vi.stubGlobal('crypto', {
  ...globalThis.crypto,
  randomUUID: vi.fn(() => 'test-uuid'),
})

describe('RSS Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Reset rate limit mocks to default success state
    vi.mocked(rateLimitByUser).mockResolvedValue({
      success: true,
      remaining: 10,
      reset: Date.now() + 60000,
    })
    vi.mocked(rateLimitByAction).mockResolvedValue({
      success: true,
      remaining: 10,
      reset: Date.now() + 60000,
    })
    vi.mocked(getUserTier).mockResolvedValue({
      tier: 'pro',
      features: {
        rotationModeSelectable: true,
        rotationIntervalAdjustable: true,
        rotationAngleAdjustable: true,
        fontSizeAdjustable: true,
        layoutModeSelectable: true,
        customRssEnabled: true,
        opmlImportExportEnabled: true,
        adsDisableable: true,
        statsPreviewEnabled: true,
        statsFullEnabled: true,
        healthRemindersEnabled: true,
        exerciseGoalsEnabled: true,
        keyboardShortcutsEnabled: true,
        cloudSyncEnabled: true,
      },
      isGuest: false,
      isMember: false,
      isPro: true,
      user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
      hasFeature: vi.fn(() => true),
    })
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('getRSSSources', () => {
    it('should return empty array for unauthenticated users', async () => {
      vi.mocked(auth).mockResolvedValue(null)

      const result = await getRSSSources()

      expect(result).toEqual([])
    })

    it('should return RSS sources for authenticated users', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)

      const result = await getRSSSources()

      expect(result).toHaveLength(mockRSSSources.length)
      expect(getStorageItemStrict).toHaveBeenCalledWith('user:test-user-id:rss-sources')
    })

    it('should return empty array when no sources exist', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(null)

      const result = await getRSSSources()

      expect(result).toEqual([])
    })

    it('should skip invalid sources instead of dropping the whole list', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      // One corrupted entry must not wipe the other stored sources.
      vi.mocked(getStorageItemStrict).mockResolvedValue([
        { invalid: 'source-shape' },
        ...mockRSSSources,
      ] as unknown as typeof mockRSSSources)
      vi.mocked(validateOrThrow).mockImplementation(((_schema: unknown, data: unknown) => {
        if (data && typeof data === 'object' && 'invalid' in data) {
          throw new Error('Invalid RSS source')
        }
        return data
      }) as unknown as typeof validateOrThrow)

      const result = await getRSSSources()

      expect(result).toHaveLength(mockRSSSources.length)
    })

    it('should propagate storage errors instead of returning an empty list', async () => {
      // A transient KV failure must abort write callers, otherwise a
      // subsequent write would persist an empty list over stored data.
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockRejectedValue(new Error('Storage error'))

      await expect(getRSSSources()).rejects.toThrow('Storage error')
    })
  })

  describe('addRSSSource', () => {
    const newSource = {
      name: 'New RSS Feed',
      url: 'https://example.com/new-rss.xml',
      description: 'A new RSS feed',
      language: 'zh' as const,
      enabled: true,
      tags: ['tech'],
    }

    it('should throw error for unauthenticated users', async () => {
      vi.mocked(auth).mockResolvedValue(null)

      await expect(addRSSSource(newSource)).rejects.toThrow('sign in')
    })

    it('should add RSS source successfully', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue([])
      vi.mocked(setStorageItem).mockResolvedValue(undefined)
      mockFetch.mockImplementation(async () => feedResponse())

      const result = await addRSSSource(newSource)

      expect(result.id).toBe('test-uuid')
      expect(result.name).toBe(newSource.name)
      expect(result.order).toBe(0)
      expect(result.failureCount).toBe(0)
      expect(setStorageItem).toHaveBeenCalled()
    })

    it('should respect rate limits', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(rateLimitByAction).mockResolvedValue({
        success: false,
        remaining: 0,
        reset: Date.now() + 60000,
      })

      await expect(addRSSSource(newSource)).rejects.toThrow('Too many')
    })

    it('should validate RSS URL accessibility', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue([])
      mockFetch.mockImplementation(async () => new Response('not found', { status: 404 }))

      await expect(addRSSSource(newSource)).rejects.toThrow()
    })

    it('should limit maximum number of RSS sources', async () => {
      const maxSources = Array(50).fill(mockRSSSources[0])

      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(maxSources)

      await expect(addRSSSource(newSource)).rejects.toThrow('Maximum number')
    })

    it('should set correct order for new source', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)
      vi.mocked(setStorageItem).mockResolvedValue(undefined)
      mockFetch.mockImplementation(async () => feedResponse())

      const result = await addRSSSource(newSource)

      expect(result.order).toBe(mockRSSSources.length)
    })

    it('should handle fetch timeout', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue([])
      mockFetch.mockRejectedValue(new Error('Timeout'))

      await expect(addRSSSource(newSource)).rejects.toThrow()
    })
  })

  describe('updateRSSSource', () => {
    it('should throw error for unauthenticated users', async () => {
      vi.mocked(auth).mockResolvedValue(null)

      await expect(updateRSSSource('1', { name: 'Updated' })).rejects.toThrow('sign in')
    })

    it('should update RSS source successfully', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)
      vi.mocked(setStorageItem).mockResolvedValue(undefined)

      const result = await updateRSSSource('1', { name: 'Updated Name' })

      expect(result.name).toBe('Updated Name')
      expect(setStorageItem).toHaveBeenCalled()
    })

    it('should throw error when source not found', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)

      await expect(updateRSSSource('non-existent', { name: 'Updated' })).rejects.toThrow(
        'not found'
      )
    })

    it('should respect rate limits', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(rateLimitByAction).mockResolvedValue({
        success: false,
        remaining: 0,
        reset: Date.now() + 60000,
      })

      await expect(updateRSSSource('1', { name: 'Updated' })).rejects.toThrow('Too many requests')
    })

    it('should persist url changes when updating source', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)
      vi.mocked(setStorageItem).mockResolvedValue(undefined)

      // Changing the URL re-validates it through the SSRF-safe fetcher.
      mockFetch.mockImplementation(async () => feedResponse())

      const result = await updateRSSSource('1', { url: 'https://example.com/updated.xml' })

      expect(result.url).toBe('https://example.com/updated.xml')
      expect(mockFetch).toHaveBeenCalled()
    })
  })

  describe('deleteRSSSource', () => {
    it('should throw error for unauthenticated users', async () => {
      vi.mocked(auth).mockResolvedValue(null)

      await expect(deleteRSSSource('1')).rejects.toThrow('sign in')
    })

    it('should delete RSS source successfully', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)
      vi.mocked(setStorageItem).mockResolvedValue(undefined)

      await deleteRSSSource('1')

      expect(setStorageItem).toHaveBeenCalledWith(
        'user:test-user-id:rss-sources',
        expect.arrayContaining([expect.objectContaining({ id: '2' })])
      )
    })

    it('should throw error when source not found', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)

      await expect(deleteRSSSource('non-existent')).rejects.toThrow('not found')
    })
  })

  describe('reorderRSSSources', () => {
    it('should throw error for unauthenticated users', async () => {
      vi.mocked(auth).mockResolvedValue(null)

      await expect(reorderRSSSources(['1', '2'])).rejects.toThrow('sign in')
    })

    it('should reorder RSS sources successfully', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)
      vi.mocked(setStorageItem).mockResolvedValue(undefined)

      const result = await reorderRSSSources(['2', '1'])

      expect(result[0].id).toBe('2')
      expect(result[0].order).toBe(0)
      expect(result[1].id).toBe('1')
      expect(result[1].order).toBe(1)
      expect(setStorageItem).toHaveBeenCalled()
    })

    it('should throw error when source not found', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)

      await expect(reorderRSSSources(['1', 'non-existent'])).rejects.toThrow(
        'Unknown RSS source id'
      )
    })

    it('should reject a partial reorder instead of dropping sources', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)

      await expect(reorderRSSSources(['1'])).rejects.toThrow('must include every RSS source')
    })
  })

  describe('exportOPML', () => {
    it('should throw error for unauthenticated users', async () => {
      vi.mocked(auth).mockResolvedValue(null)

      await expect(exportOPML()).rejects.toThrow('sign in')
    })

    it('should export OPML successfully', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)

      const result = await exportOPML()

      expect(result).toContain('<?xml version="1.0" encoding="UTF-8"?>')
      expect(result).toContain('<opml version="2.0">')
      expect(result).toContain('Shaking Head News - RSS Sources')
      expect(result).toContain(mockRSSSources[0].name)
      expect(result).toContain(mockRSSSources[0].url)
    })

    it('should throw error when no sources to export', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue([])

      await expect(exportOPML()).rejects.toThrow('No RSS sources')
    })

    it('should include all sources in OPML', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue(mockRSSSources)

      const result = await exportOPML()

      mockRSSSources.forEach((source) => {
        expect(result).toContain(source.name)
        expect(result).toContain(source.url)
      })
    })
  })

  describe('importOPML', () => {
    it('should import nested OPML outlines with XML attributes', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue([])
      vi.mocked(setStorageItem).mockResolvedValue(undefined)

      const result = await importOPML(`<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <body>
    <outline text="Tech">
      <outline text="Example Feed" type="rss" xmlUrl="https://example.com/rss.xml" />
    </outline>
  </body>
</opml>`)

      expect(result).toEqual({ imported: 1, skipped: 0 })
      expect(setStorageItem).toHaveBeenCalledWith(
        'user:test-user-id:rss-sources',
        expect.arrayContaining([
          expect.objectContaining({
            name: 'Example Feed',
            url: 'https://example.com/rss.xml',
          }),
        ])
      )
    })

    it('should skip duplicate URLs within a single OPML import', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue([])
      vi.mocked(setStorageItem).mockResolvedValue(undefined)

      const result = await importOPML(`<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <body>
    <outline text="Example One" type="rss" xmlUrl="https://example.com/rss.xml" />
    <outline text="Example Two" type="rss" xmlUrl="https://example.com/rss.xml" />
  </body>
</opml>`)

      expect(result).toEqual({ imported: 1, skipped: 1 })
      expect(vi.mocked(setStorageItem).mock.calls[0]?.[1]).toHaveLength(1)
    })

    it('should skip private and relative URLs during OPML import instead of crashing', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getStorageItemStrict).mockResolvedValue([])
      vi.mocked(setStorageItem).mockResolvedValue(undefined)

      const result = await importOPML(`<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <body>
    <outline type="rss" xmlUrl="/relative/feed.xml" />
    <outline text="Loopback" type="rss" xmlUrl="http://127.0.0.1/rss.xml" />
    <outline text="Public" type="rss" xmlUrl="https://example.com/rss.xml" />
  </body>
</opml>`)

      expect(result).toEqual({ imported: 1, skipped: 0 })
      expect(vi.mocked(setStorageItem).mock.calls[0]?.[1]).toEqual([
        expect.objectContaining({
          name: 'Public',
          url: 'https://example.com/rss.xml',
        }),
      ])
    })

    it('should reject custom RSS mutations for non-Pro members', async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        expires: new Date().toISOString(),
      })
      vi.mocked(getUserTier).mockResolvedValue({
        tier: 'member',
        features: {
          rotationModeSelectable: true,
          rotationIntervalAdjustable: true,
          rotationAngleAdjustable: true,
          fontSizeAdjustable: true,
          layoutModeSelectable: true,
          customRssEnabled: false,
          opmlImportExportEnabled: false,
          adsDisableable: false,
          statsPreviewEnabled: true,
          statsFullEnabled: false,
          healthRemindersEnabled: false,
          exerciseGoalsEnabled: false,
          keyboardShortcutsEnabled: false,
          cloudSyncEnabled: true,
        },
        isGuest: false,
        isMember: true,
        isPro: false,
        user: { id: 'test-user-id', name: 'Test User', email: 'test@example.com' },
        hasFeature: vi.fn(() => false),
      })

      await expect(getRSSSources()).resolves.toEqual([])
      await expect(
        addRSSSource({
          name: 'Blocked',
          url: 'https://example.com/rss.xml',
          language: 'zh',
          enabled: true,
          tags: [],
        })
      ).rejects.toThrow(/Pro subscription/)
      await expect(importOPML('<opml version="2.0"><body /></opml>')).rejects.toThrow(
        /Pro subscription/
      )
    })
  })
})
