import { AboutClient } from '@/src/components/about/about-client'
import { useDocumentTitle } from '@/src/hooks/use-document-title'
import { useI18n } from '@/src/lib/i18n'

export function AboutPage() {
  const { language } = useI18n()
  useDocumentTitle(
    language === 'zh' ? '关于 · 摇头新闻 Cloudflare 版' : 'About · Shaking Head News'
  )
  return <AboutClient />
}
