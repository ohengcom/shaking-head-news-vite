import { Link } from 'react-router-dom'
import { Button } from '@/src/components/ui/button'
import { useDocumentTitle } from '@/src/hooks/use-document-title'
import { useI18n } from '@/src/lib/i18n'

export function NotFoundPage() {
  const { t, language } = useI18n()
  useDocumentTitle(
    language === 'zh' ? '页面未找到 · 摇头新闻' : 'Page Not Found · Shaking Head News'
  )

  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center py-20 text-center">
      <div className="font-mono text-5xl font-bold text-[hsl(var(--primary))]">404</div>
      <h1 className="mt-4 text-2xl font-bold tracking-tight">{t('notFoundTitle')}</h1>
      <p className="mt-2 text-sm text-[hsl(var(--muted-foreground))]">{t('notFoundDesc')}</p>
      <Link to="/" className="mt-6">
        <Button className="rounded-full px-6">{t('backHome')}</Button>
      </Link>
    </div>
  )
}
