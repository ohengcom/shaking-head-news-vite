import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from '@/lib/i18n'
import { Bell, BellOff, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { checkHealthReminderViaApi } from '@/lib/api/stats-client'
import {
  getCachedSettings,
  invalidateSettingsCache,
  primeSettingsCache,
} from '@/lib/api/settings-cache'
import { updateSettingsViaApi } from '@/lib/api/settings-client'

interface HealthReminderProps {
  dailyGoal: number
  currentCount: number
}

function getBrowserNotificationPermission(): NotificationPermission | 'default' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'default'
  }

  return Notification.permission
}

export function HealthReminder({ dailyGoal, currentCount }: HealthReminderProps) {
  const t = useTranslations('stats')
  const { toast } = useToast()
  const [permission, setPermission] = useState<NotificationPermission | 'default'>(
    getBrowserNotificationPermission
  )
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () => getBrowserNotificationPermission() === 'granted'
  )
  const goalAchieved = currentCount >= dailyGoal
  const lastGoalAchieved = useRef(goalAchieved)

  // Sync with saved user notification preference
  useEffect(() => {
    let cancelled = false

    void (async () => {
      const result = await getCachedSettings()
      if (cancelled || !result?.success || !result.settings) {
        return
      }

      const currentPermission = getBrowserNotificationPermission()
      setPermission(currentPermission)
      setNotificationsEnabled(
        currentPermission === 'granted' && result.settings.notificationsEnabled !== false
      )
    })()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (goalAchieved && !lastGoalAchieved.current) {
      toast({
        title: t('goalAchieved'),
        description: t('goalAchievedMessage', { count: currentCount }),
        duration: 5000,
      })
    }

    lastGoalAchieved.current = goalAchieved
  }, [currentCount, goalAchieved, t, toast])

  const sendNotification = useCallback(() => {
    if (!notificationsEnabled || permission !== 'granted') return
    if (typeof window === 'undefined') return

    try {
      const notification = new Notification(t('healthReminderTitle'), {
        body: t('healthReminderBody'),
        icon: '/icons/ytkxw.png',
        badge: '/icons/ytkxw.png',
        tag: 'health-reminder',
        requireInteraction: false,
        silent: false,
      })

      notification.onclick = () => {
        window.focus()
        notification.close()
      }

      setTimeout(() => notification.close(), 10000)
    } catch (error) {
      console.error('Failed to send notification:', error)
    }
  }, [notificationsEnabled, permission, t])

  useEffect(() => {
    if (!notificationsEnabled) return

    const checkReminder = async () => {
      try {
        const { shouldRemind } = await checkHealthReminderViaApi()

        if (shouldRemind) {
          sendNotification()
        }
      } catch (error) {
        console.error('Failed to check health reminder:', error)
      }
    }

    const interval = setInterval(checkReminder, 30 * 60 * 1000)

    return () => clearInterval(interval)
  }, [notificationsEnabled, sendNotification])

  const persistNotificationPreference = async (enabled: boolean) => {
    const result = await updateSettingsViaApi({ notificationsEnabled: enabled })
    if (result.success && result.settings) {
      primeSettingsCache({
        success: true,
        authenticated: Boolean(result.settings.userId),
        settings: result.settings,
      })
    } else {
      invalidateSettingsCache()
    }
  }

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast({
        title: t('notificationNotSupported'),
        description: t('notificationNotSupportedMessage'),
        variant: 'destructive',
      })
      return
    }

    try {
      const nextPermission = await Notification.requestPermission()
      setPermission(nextPermission)
      const enabled = nextPermission === 'granted'
      setNotificationsEnabled(enabled)

      if (enabled) {
        void persistNotificationPreference(true)
        toast({
          title: t('notificationEnabled'),
          description: t('notificationEnabledMessage'),
        })
      } else {
        toast({
          title: t('notificationDenied'),
          description: t('notificationDeniedMessage'),
          variant: 'destructive',
        })
      }
    } catch (error) {
      console.error('Failed to request notification permission:', error)
    }
  }

  const disableNotifications = () => {
    setNotificationsEnabled(false)
    void persistNotificationPreference(false)
    toast({
      title: t('notificationDisabled'),
      description: t('notificationDisabledMessage'),
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>{t('healthReminder')}</span>
          {goalAchieved && <CheckCircle2 className="h-5 w-5 text-green-500" aria-hidden="true" />}
        </CardTitle>
        <CardDescription>{t('healthReminderDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium">
              {notificationsEnabled ? t('notificationsOn') : t('notificationsOff')}
            </p>
            <p className="text-muted-foreground text-xs">
              {notificationsEnabled
                ? t('notificationsOnDescription')
                : t('notificationsOffDescription')}
            </p>
          </div>
          <div>
            {!notificationsEnabled ? (
              <Button onClick={requestNotificationPermission} variant="outline" size="sm">
                <Bell className="mr-2 h-4 w-4" aria-hidden="true" />
                {t('enableNotifications')}
              </Button>
            ) : (
              <Button onClick={disableNotifications} variant="outline" size="sm">
                <BellOff className="mr-2 h-4 w-4" aria-hidden="true" />
                {t('disableNotifications')}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
