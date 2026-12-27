import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import { useTranslations } from '@/lib/i18n'
import { AdBanner } from '@/components/ads/AdBanner'
import { RefreshButton } from '@/components/common/RefreshButton'
import { NewsList } from '@/components/news/NewsList'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSession } from '@/lib/auth-client'
import { getHomePersonalizationViaApi } from '@/lib/api/home-client'
import { primeSettingsCache } from '@/lib/api/settings-cache'
import { HOT_LIST_SOURCES } from '@/lib/constants/hot-list-sources'
import { useToast } from '@/hooks/use-toast'
import type { HomePersonalizationPayload } from '@/types/home'
import type { NewsItem } from '@/types/news'

interface HomePageContentProps {
  dailyNews: NewsItem[]
  aiNews: NewsItem[]
  onRefreshPublicFeed?: () => Promise<boolean>
}

interface HomeShellProps {
  children: ReactNode
  isPro: boolean
  adsEnabled: boolean
}

function HomeShell({ children, isPro, adsEnabled }: HomeShellProps) {
  const [isWideViewport, setIsWideViewport] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return
    }

    const mediaQuery = window.matchMedia('(min-width: 1280px)')
    const sync = () => setIsWideViewport(mediaQuery.matches)

    sync()
    mediaQuery.addEventListener('change', sync)
    return () => mediaQuery.removeEventListener('change', sync)
  }, [])

  return (
    <div className="container mx-auto py-8">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[200px_1fr_200px] xl:gap-24">
        {isWideViewport && (
          <aside className="sticky top-0 hidden h-screen flex-col justify-center xl:flex">
            <AdBanner
              position="sidebar"
              size="large"
              className="min-h-[600px] w-full"
              initialIsPro={isPro}
              initialAdsEnabled={adsEnabled}
            />
          </aside>
        )}

        <div className="mx-auto w-full max-w-4xl">{children}</div>

        {isWideViewport && (
          <aside className="sticky top-0 hidden h-screen flex-col justify-center xl:flex">
            <AdBanner
              position="sidebar"
              size="large"
              className="min-h-[600px] w-full"
              initialIsPro={isPro}
              initialAdsEnabled={adsEnabled}
            />
          </aside>
        )}
      </div>
    </div>
  )
}

export function HomePageContent({ dailyNews, aiNews, onRefreshPublicFeed }: HomePageContentProps) {
  const { status } = useSession()
  const t = useTranslations('home')
  const tNews = useTranslations('news')
  const tPage = useTranslations('page')
  const { toast } = useToast()
  const [personalization, setPersonalization] = useState<HomePersonalizationPayload | null>(null)
  const [personalizationError, setPersonalizationError] = useState<string | null>(null)

  const loadPersonalization = useCallback(
    async (options: { refresh?: boolean } = {}) => {
      const result = await getHomePersonalizationViaApi(options)
      if (result.success && result.payload) {
        setPersonalization(result.payload)
        setPersonalizationError(null)
        primeSettingsCache({
          success: true,
          authenticated: Boolean(result.payload.settings.userId),
          settings: result.payload.settings,
        })
        return true
      }

      setPersonalization(null)
      setPersonalizationError(result.error || t('loadPersonalizationError'))
      return false
    },
    [t]
  )

  useEffect(() => {
    let isCancelled = false

    if (status !== 'authenticated') {
      setPersonalization(null)
      setPersonalizationError(null)
      return () => {
        isCancelled = true
      }
    }

    void (async () => {
      const result = await getHomePersonalizationViaApi()
      if (isCancelled) {
        return
      }

      if (result.success && result.payload) {
        setPersonalization(result.payload)
        setPersonalizationError(null)
        primeSettingsCache({
          success: true,
          authenticated: Boolean(result.payload.settings.userId),
          settings: result.payload.settings,
        })
      } else {
        setPersonalization(null)
        setPersonalizationError(result.error || t('loadPersonalizationError'))
      }
    })()

    return () => {
      isCancelled = true
    }
  }, [status, t])

  const handleRefreshAll = useCallback(async () => {
    const [publicOk, personalOk] = await Promise.all([
      onRefreshPublicFeed ? onRefreshPublicFeed() : Promise.resolve(true),
      status === 'authenticated' ? loadPersonalization({ refresh: true }) : Promise.resolve(true),
    ])

    if (publicOk && personalOk) {
      toast({
        title: tNews('refreshSuccess'),
        description: tNews('refreshSuccessDescription'),
      })
    }
  }, [loadPersonalization, onRefreshPublicFeed, status, tNews, toast])

  const mergedNews = useMemo(() => [...dailyNews, ...aiNews], [dailyNews, aiNews])

  if (status !== 'authenticated') {
    return (
      <HomeShell isPro={false} adsEnabled={true}>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
            <p className="text-muted-foreground mt-2">{t('subtitle')}</p>
          </div>
          {onRefreshPublicFeed ? <RefreshButton onRefresh={handleRefreshAll} /> : null}
        </div>

        <div className="space-y-6">
          <div className="xl:hidden">
            <AdBanner
              position="inline"
              size="medium"
              className="w-full"
              initialIsPro={false}
              initialAdsEnabled={true}
            />
          </div>
          <NewsList news={mergedNews} showLoginCTA={status === 'unauthenticated'} />
        </div>
      </HomeShell>
    )
  }

  const settings = personalization?.settings
  const isPro = settings?.isPro ?? false
  const adsEnabled = settings?.adsEnabled ?? true
  const enabledSourceIds = (settings?.newsSources || [])
    .filter((id) => id !== 'everydaynews')
    .filter((id) => HOT_LIST_SOURCES.some((source) => source.id === id))
  const customNews = personalization?.customNews || []
  const dynamicNewsMap = personalization?.dynamicNewsMap || {}
  const tabsKey = `${isPro ? 'pro' : 'member'}:${enabledSourceIds.join(',') || 'default'}`

  return (
    <HomeShell isPro={isPro} adsEnabled={adsEnabled}>
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="text-muted-foreground mt-2">{t('subtitle')}</p>
      </div>

      <Tabs key={tabsKey} defaultValue={isPro ? 'custom' : 'daily'} className="w-full">
        <div className="mb-6 xl:hidden">
          <AdBanner
            position="inline"
            size="medium"
            className="w-full"
            initialIsPro={isPro}
            initialAdsEnabled={adsEnabled}
          />
        </div>

        <TabsList className="scrollbar-hide mb-6 flex h-auto w-full justify-start overflow-x-auto whitespace-nowrap sm:w-auto">
          {isPro && <TabsTrigger value="custom">{tPage('myFeed')}</TabsTrigger>}
          <TabsTrigger value="daily">{tNews('daily')}</TabsTrigger>
          <TabsTrigger value="ai">{tNews('ai')}</TabsTrigger>
          {enabledSourceIds.map((id) => {
            const source = HOT_LIST_SOURCES.find((item) => item.id === id)
            return (
              <TabsTrigger key={id} value={id}>
                {source?.icon} {source?.name}
              </TabsTrigger>
            )
          })}
        </TabsList>

        {personalizationError && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>{tNews('error')}</AlertTitle>
            <AlertDescription>{personalizationError}</AlertDescription>
          </Alert>
        )}

        {isPro && (
          <TabsContent value="custom" className="min-h-[500px] space-y-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">{tPage('myCustomFeed')}</h2>
              <RefreshButton onRefresh={handleRefreshAll} />
            </div>
            {customNews.length > 0 ? (
              <NewsList news={customNews} showLoginCTA={false} />
            ) : (
              <Alert>
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>{tPage('noCustomFeeds')}</AlertTitle>
                <AlertDescription>{tPage('noCustomFeedsDescription')}</AlertDescription>
              </Alert>
            )}
          </TabsContent>
        )}

        <TabsContent value="daily" className="min-h-[500px] space-y-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">{tNews('daily')}</h2>
            <RefreshButton onRefresh={handleRefreshAll} />
          </div>
          <NewsList news={dailyNews} showLoginCTA={false} />
        </TabsContent>

        <TabsContent value="ai" className="min-h-[500px] space-y-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">{tPage('itNewsAi')}</h2>
            <RefreshButton onRefresh={handleRefreshAll} />
          </div>
          <NewsList news={aiNews} showLoginCTA={false} />
        </TabsContent>

        {enabledSourceIds.map((id) => {
          const source = HOT_LIST_SOURCES.find((item) => item.id === id)
          const news = dynamicNewsMap[id] || []

          return (
            <TabsContent key={id} value={id} className="min-h-[500px] space-y-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">{source?.name}</h2>
                <RefreshButton onRefresh={handleRefreshAll} />
              </div>
              <NewsList news={news} showLoginCTA={false} />
            </TabsContent>
          )
        })}
      </Tabs>
    </HomeShell>
  )
}
