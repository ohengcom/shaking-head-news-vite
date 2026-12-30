import { ScienceGuideClient } from '@/src/components/guide/science-guide-client'
import { useDocumentTitle } from '@/src/hooks/use-document-title'
import { useI18n } from '@/src/lib/i18n'

export function GuidePage() {
  const { language } = useI18n()
  useDocumentTitle(
    language === 'zh' ? '科学放松指南 · 摇头新闻' : 'The Science Behind · Shaking Head News'
  )
  return <ScienceGuideClient />
}
