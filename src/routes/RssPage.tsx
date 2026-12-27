import { useCallback, useEffect, useState } from 'react'
import { AddRSSSourceDialog } from '@/components/rss/AddRSSSourceDialog'
import { ExportOPMLButton } from '@/components/rss/ExportOPMLButton'
import { ImportOPMLButton } from '@/components/rss/ImportOPMLButton'
import { RSSSourceList } from '@/components/rss/RSSSourceList'
import { UpgradePrompt } from '@/components/tier/UpgradePrompt'
import { useUserTier } from '@/hooks/use-user-tier'
import { getRSSSourcesViaApi } from '@/lib/api/rss-client'
import type { RSSSource } from '@/types/rss'
import { useDocumentTitle } from '@/src/hooks/use-document-title'
import { useTranslations } from '@/lib/i18n'

export function RssPage() {
  const { isPro, isLoading: isTierLoading, togglePro } = useUserTier()
  const [sources, setSources] = useState<RSSSource[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const t = useTranslations('rss')

  useDocumentTitle(t('title'))

  const loadSources = useCallback(async () => {
    setIsLoading(true)
    const result = await getRSSSourcesViaApi()

    if (!result.success || !result.payload) {
      setError(result.error || t('loadError'))
      setIsLoading(false)
      return
    }

    setSources(result.payload)
    setError(null)
    setIsLoading(false)
  }, [t])

  useEffect(() => {
    if (isTierLoading || !isPro) {
      return
    }

    let cancelled = false

    void (async () => {
      setIsLoading(true)
      const result = await getRSSSourcesViaApi()

      if (cancelled) {
        return
      }

      if (!result.success || !result.payload) {
        setError(result.error || t('loadError'))
        setIsLoading(false)
        return
      }

      setSources(result.payload)
      setError(null)
      setIsLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [isPro, isTierLoading, t])

  if (isTierLoading) {
    return (
      <div className="text-muted-foreground container mx-auto px-4 py-12 text-sm">
        {t('loading')}
      </div>
    )
  }

  if (!isPro) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground mt-2">{t('subtitle')}</p>
        </div>
        <UpgradePrompt
          variant="modal"
          onAction={() => {
            void togglePro()
          }}
        />
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground mt-2">{t('subtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <ImportOPMLButton onImported={() => void loadSources()} />
          <ExportOPMLButton />
          <AddRSSSourceDialog onAdded={() => void loadSources()} />
        </div>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground text-sm">{t('loading')}</div>
      ) : error ? (
        <div className="text-destructive text-sm">{error}</div>
      ) : (
        <RSSSourceList initialSources={sources} />
      )}
    </div>
  )
}
