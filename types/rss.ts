import { z } from 'zod'

export const RSSSourceSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(200),
  url: z.string().url(),
  description: z.string().max(500).optional(),
  language: z.enum(['zh', 'en']),
  enabled: z.boolean(),
  tags: z.array(z.string().max(50)).default([]),
  order: z.number(),
  lastFetchedAt: z.string().datetime().optional(),
  failureCount: z.number().default(0),
})

export const RSSSourceInputSchema = z.object({
  name: z.string().trim().min(1, 'RSS name is required').max(200),
  url: z.string().trim().min(1, 'RSS URL is required'),
  description: z.string().max(500).optional(),
  language: z.enum(['zh', 'en']).default('zh'),
  enabled: z.boolean().default(true),
  tags: z.array(z.string()).default([]),
})

export type RSSSource = z.infer<typeof RSSSourceSchema>
export type RSSSourceInput = z.infer<typeof RSSSourceInputSchema>
