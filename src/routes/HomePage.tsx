import { NeckLabStage } from '@/src/components/lab/neck-lab-stage'
import { useDocumentTitle } from '@/src/hooks/use-document-title'
import { useI18n } from '@/src/lib/i18n'

export function HomePage() {
  const { language } = useI18n()
  useDocumentTitle(
    language === 'zh'
      ? '摇头新闻 · Desktop Neck Lab 桌面 3 分钟颈眼微休息'
      : 'Shaking Head News · Desktop Neck Lab'
  )
  return <NeckLabStage />
}
