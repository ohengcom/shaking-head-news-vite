import { z } from 'zod'

function isHttpUrl(value: string | undefined): boolean {
  if (!value) return true
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

// 实际 API 返回的格式
export const RawNewsResponseSchema = z.object({
  date: z.string(),
  content: z.array(z.string()),
})

export type RawNewsResponse = z.infer<typeof RawNewsResponseSchema>

// 转换后的新闻项格式
export const NewsItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  url: z
    .string()
    .optional()
    .refine(isHttpUrl, { message: 'News URL must be an absolute http(s) URL' }),
  source: z.string(),
  publishedAt: z.string(),
  category: z.string().optional(),
  imageUrl: z
    .string()
    .optional()
    .refine(isHttpUrl, { message: 'News image URL must be an absolute http(s) URL' }),
})

export type NewsItem = z.infer<typeof NewsItemSchema>

export const NewsResponseSchema = z.object({
  items: z.array(NewsItemSchema),
  total: z.number(),
  updatedAt: z.string(),
})

export type NewsResponse = z.infer<typeof NewsResponseSchema>

export interface HomeFeedResponse {
  success: boolean
  error?: string
  degraded?: boolean
  payload?: {
    dailyNews: NewsItem[]
    aiNews: NewsItem[]
  }
}
