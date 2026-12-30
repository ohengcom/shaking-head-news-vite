import { createBrowserRouter, Link, Outlet, useRouteError } from 'react-router-dom'
import { AppPreferencesProvider } from '@/src/components/app-preferences-provider'
import { AppShell } from '@/src/components/app-shell'
import { ThemeProvider } from '@/src/components/theme-provider'
import { Button } from '@/src/components/ui/button'
import { useI18n } from '@/src/lib/i18n'
import { HomePage } from '@/src/routes/HomePage'

function RouteFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="rounded-full border border-dashed border-[hsl(var(--border))] px-4 py-2 text-xs text-[hsl(var(--muted-foreground))]">
        Loading...
      </div>
    </div>
  )
}

function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider defaultTheme="system">
      <AppPreferencesProvider>{children}</AppPreferencesProvider>
    </ThemeProvider>
  )
}

export function App() {
  return (
    <Providers>
      <AppShell>
        <Outlet />
      </AppShell>
    </Providers>
  )
}

function ErrorContent({ error }: { error: unknown }) {
  const { t } = useI18n()
  const devDetail = import.meta.env.DEV && error instanceof Error ? error.message : null

  return (
    <div className="flex min-h-screen items-center justify-center bg-[hsl(var(--background))] px-4 text-[hsl(var(--foreground))]">
      <div className="max-w-md rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6 text-center shadow-[var(--shadow-md)]">
        <h1 className="text-xl font-bold tracking-tight">{t('errorTitle')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
          {t('errorDesc')}
        </p>
        {devDetail && (
          <p className="mt-3 rounded-lg bg-[hsl(var(--surface-subtle))] p-2.5 font-mono text-xs text-[hsl(var(--destructive))]">
            {devDetail}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button onClick={() => window.location.reload()} className="rounded-full px-5">
            {t('retry')}
          </Button>
          <Link to="/">
            <Button variant="outline" className="rounded-full px-5">
              {t('backHome')}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}

function AppErrorBoundary() {
  const error = useRouteError()
  return (
    <Providers>
      <ErrorContent error={error} />
    </Providers>
  )
}

export const router = createBrowserRouter([
  {
    path: '/',
    Component: App,
    ErrorBoundary: AppErrorBoundary,
    HydrateFallback: RouteFallback,
    children: [
      {
        index: true,
        Component: HomePage,
      },
      {
        path: 'guide',
        lazy: async () => {
          const { GuidePage } = await import('@/src/routes/GuidePage')
          return { Component: GuidePage }
        },
      },
      {
        path: 'about',
        lazy: async () => {
          const { AboutPage } = await import('@/src/routes/AboutPage')
          return { Component: AboutPage }
        },
      },
      {
        path: '*',
        lazy: async () => {
          const { NotFoundPage } = await import('@/src/routes/NotFoundPage')
          return { Component: NotFoundPage }
        },
      },
    ],
  },
])
