import { useCallback, useEffect, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { HomePageContent } from '@/components/home/HomePageContent'
import { NewsListSkeleton } from '@/components/news/NewsListSkeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { getHomeFeedViaApi, getInitialHomeFeed } from '@/lib/api/content-client'
import type { NewsItem } from '@/types/news'
import { useDocumentTitle } from '@/src/hooks/use-document-title'
import { useAppLocale, useTranslations } from '@/lib/i18n'
import { useToast } from '@/hooks/use-toast'

export function HomePage() {
  const locale = useAppLocale()
  const initialFeed = getInitialHomeFeed(locale)
  const [dailyNews, setDailyNews] = useState<NewsItem[]>(
    () => initialFeed?.payload?.dailyNews ?? []
  )
  const [aiNews, setAiNews] = useState<NewsItem[]>(() => initialFeed?.payload?.aiNews ?? [])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(() => !initialFeed?.payload)
  const t = useTranslations('home')
  const tCommon = useTranslations('common')
  const tNews = useTranslations('news')
  const { toast } = useToast()

  useDocumentTitle(t('title'))

  useEffect(() => {
    let cancelled = false
    const snapshot = getInitialHomeFeed(locale)

    if (snapshot?.payload) {
      setDailyNews(snapshot.payload.dailyNews)
      setAiNews(snapshot.payload.aiNews)
      setError(null)
      setIsLoading(false)
      return () => {
        cancelled = true
      }
    }

    void (async () => {
      setIsLoading(true)
      const result = await getHomeFeedViaApi(locale)

      if (cancelled) {
        return
      }

      if (!result.success || !result.payload) {
        setError(result.error || t('loadErrorDescription'))
        setIsLoading(false)
        return
      }

      setDailyNews(result.payload.dailyNews)
      setAiNews(result.payload.aiNews)
      setError(null)
      setIsLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [locale, t])

  const handleRefreshHomeFeed = useCallback(async () => {
    const result = await getHomeFeedViaApi(locale, { refresh: true })
    if (!result.success || !result.payload) {
      toast({
        title: tNews('refreshError'),
        description: result.error || t('loadErrorDescription'),
        variant: 'destructive',
      })
      return false
    }

    setDailyNews(result.payload.dailyNews)
    setAiNews(result.payload.aiNews)
    setError(null)
    return true
  }, [locale, t, tNews, toast])

  if (isLoading) {
    return (
      <div className="container mx-auto max-w-4xl py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground mt-2">{t('subtitle')}</p>
        </div>
        <NewsListSkeleton />
        <span className="sr-only">{t('loadingFeed')}</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto max-w-4xl py-10">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground mt-2">{t('subtitle')}</p>
        </div>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>{tCommon('error')}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-4">
            <span>{error}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleRefreshHomeFeed()}
            >
              {tCommon('retry')}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <HomePageContent
      dailyNews={dailyNews}
      aiNews={aiNews}
      onRefreshPublicFeed={handleRefreshHomeFeed}
    />
  )
}
