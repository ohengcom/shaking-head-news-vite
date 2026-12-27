import Link from '@/lib/link'
import { usePathname } from '@/lib/router'
import { Newspaper, Sparkles, Crown, Menu } from 'lucide-react'
import { ThemeToggle } from '@/components/settings/ThemeToggle'
import { Button } from '@/components/ui/button'
import { useTranslations } from '@/lib/i18n'
import { LogoutButton } from '@/components/auth/LogoutButton'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useUserTier } from '@/hooks/use-user-tier'
import { cn } from '@/lib/utils'

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.52 2.87 8.35 6.84 9.71.5.1.68-.22.68-.49v-1.9c-2.78.62-3.37-1.22-3.37-1.22-.45-1.19-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.86.09-.67.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.3 9.3 0 0 1 12 6.95c.85 0 1.7.12 2.5.35 1.9-1.33 2.74-1.05 2.74-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.95.68 1.91v2.8c0 .27.18.59.69.49A10.08 10.08 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z" />
    </svg>
  )
}

function getUserInitials(name?: string | null, email?: string | null): string {
  const normalizedName = name?.trim()
  if (normalizedName) {
    const parts = normalizedName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')

    if (parts) {
      return parts.toUpperCase()
    }
  }

  const normalizedEmail = email?.trim()
  if (normalizedEmail) {
    return normalizedEmail.charAt(0).toUpperCase()
  }

  return 'U'
}

function getFallbackAvatarDataUrl(initials: string): string {
  const text = initials.slice(0, 2) || 'U'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="100%" height="100%" fill="#3b82f6"/><text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="24" fill="#ffffff">${text}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export function Header() {
  const { user, isGuest, isMember, isPro, isLoading } = useUserTier()
  const pathname = usePathname()
  const t = useTranslations('nav')
  const tCommon = useTranslations('common')
  const tTier = useTranslations('tier')

  const userInitials = getUserInitials(user?.name, user?.email)
  const userAvatarSrc = user?.image || getFallbackAvatarDataUrl(userInitials)

  const navItems = [
    { href: '/', label: t('home') },
    { href: '/stats', label: t('stats') },
    { href: '/settings', label: t('settings') },
    ...(isPro ? [{ href: '/rss', label: t('rss') }] : []),
    { href: '/features', label: t('features') },
    { href: '/about', label: t('about') },
  ]

  const isCurrentPath = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname?.startsWith(`${href}/`)

  return (
    <>
      <a
        href="#main-content"
        className="bg-primary text-primary-foreground focus-visible:ring-ring sr-only fixed top-3 left-3 z-[100] rounded-lg px-3 py-2 text-sm font-medium shadow-md focus:not-sr-only focus-visible:ring-2 focus-visible:outline-none"
      >
        {t('skipToContent')}
      </a>

      {!isLoading && isGuest && (
        <div className="bg-primary/10 border-primary/20 border-b px-4 py-2 text-center text-sm">
          <span className="text-muted-foreground">{tTier('guestBanner')}</span>
          <Link href="/features" className="text-primary ml-2 font-medium hover:underline">
            {tTier('viewFeatures')}
          </Link>
        </div>
      )}

      <header className="border-border bg-background/80 sticky top-0 z-50 mx-4 mt-4 rounded-2xl border shadow-lg backdrop-blur-md transition-all duration-200">
        <div className="container mx-auto flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2 transition-opacity duration-200 hover:opacity-80"
            >
              <Newspaper className="text-primary h-6 w-6" aria-hidden="true" />
              <span className="text-xl font-bold">{tCommon('appName')}</span>
            </Link>

            <nav aria-label={t('primaryNav')} className="hidden items-center gap-2 md:flex">
              {navItems.map((item) => {
                const active = isCurrentPath(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-200',
                      active
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-muted-foreground hover:text-primary hover:bg-muted/50'
                    )}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild className="hidden gap-2 sm:inline-flex">
              <a
                href="https://github.com/ohengcom/shaking-head-news-vite"
                target="_blank"
                rel="noreferrer"
                aria-label="Open GitHub repository"
              >
                <GitHubIcon className="h-4 w-4" />
                GitHub
              </a>
            </Button>

            <ThemeToggle />

            <div className="md:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={t('openMenu')}>
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {navItems.map((item) => {
                    const active = isCurrentPath(item.href)
                    return (
                      <DropdownMenuItem key={item.href} asChild>
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          className={cn('cursor-pointer', active && 'text-primary font-semibold')}
                        >
                          {item.label}
                        </Link>
                      </DropdownMenuItem>
                    )
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {isLoading ? null : user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-9 gap-2 rounded-full px-2">
                    <Avatar className="h-8 w-8">
                      <AvatarImage
                        src={userAvatarSrc}
                        alt={user.name || user.email || tCommon('user')}
                      />
                      <AvatarFallback>{userInitials}</AvatarFallback>
                    </Avatar>
                    {isPro ? (
                      <Badge
                        variant="default"
                        className="gap-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Pro
                      </Badge>
                    ) : isMember ? (
                      <Badge variant="secondary" className="gap-1">
                        <Crown className="h-3 w-3" aria-hidden="true" />
                        {tTier('memberBadge')}
                      </Badge>
                    ) : null}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm leading-none font-medium">{user.name}</p>
                        {isPro && (
                          <Badge
                            variant="default"
                            className="h-5 gap-0.5 bg-gradient-to-r from-amber-500 to-orange-500 px-1.5 text-[10px] text-white"
                          >
                            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                            Pro
                          </Badge>
                        )}
                        {isMember && (
                          <Badge variant="secondary" className="h-5 gap-0.5 px-1.5 text-[10px]">
                            <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                            {tTier('memberBadge')}
                          </Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground text-xs leading-none">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/settings" className="cursor-pointer">
                      {t('settings')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/stats" className="cursor-pointer">
                      {t('stats')}
                    </Link>
                  </DropdownMenuItem>
                  {isPro ? (
                    <DropdownMenuItem asChild>
                      <Link href="/rss" className="cursor-pointer">
                        {t('rss')}
                      </Link>
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem asChild>
                    <Link href="/features" className="cursor-pointer">
                      {t('features')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/about" className="cursor-pointer">
                      {t('about')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <LogoutButton />
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button variant="outline" size="sm" asChild>
                <Link href="/login">{t('login')}</Link>
              </Button>
            )}
          </div>
        </div>
      </header>
    </>
  )
}
