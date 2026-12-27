import { useState, useTransition } from 'react'
import { RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRouter } from '@/lib/router'
import { useTranslations } from '@/lib/i18n'

interface RefreshButtonProps {
  onRefresh?: () => Promise<void> | void
}

export function RefreshButton({ onRefresh }: RefreshButtonProps) {
  const router = useRouter()
  const [isTransitionPending, startTransition] = useTransition()
  const [isAsyncPending, setIsAsyncPending] = useState(false)
  const t = useTranslations('news')

  const isPending = isTransitionPending || isAsyncPending

  const handleRefresh = () => {
    if (isPending) {
      return
    }

    if (onRefresh) {
      setIsAsyncPending(true)
      void Promise.resolve(onRefresh()).finally(() => {
        setIsAsyncPending(false)
      })
      return
    }

    startTransition(() => {
      router.refresh()
    })
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleRefresh}
      disabled={isPending}
      className="gap-2"
    >
      <RotateCw className={`h-4 w-4 ${isPending ? 'animate-spin' : ''}`} aria-hidden="true" />
      {isPending ? t('refreshing') : t('refresh')}
    </Button>
  )
}
