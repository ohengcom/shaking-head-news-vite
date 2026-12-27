import { signOut } from '@/lib/auth-client'
import { invalidateSettingsCache } from '@/lib/api/settings-cache'
import { LogOut } from 'lucide-react'
import { useTranslations } from '@/lib/i18n'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

export function LogoutButton() {
  const t = useTranslations('nav')

  return (
    <DropdownMenuItem
      className="cursor-pointer"
      onClick={() => {
        invalidateSettingsCache()
        void signOut({ callbackUrl: '/' })
      }}
    >
      <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
      <span>{t('logout')}</span>
    </DropdownMenuItem>
  )
}
