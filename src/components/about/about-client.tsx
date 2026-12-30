import { Link } from 'react-router-dom'
import { BookOpen, Cloud, ShieldCheck, Sparkles } from 'lucide-react'
import { Badge } from '@/src/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card'
import { useI18n } from '@/src/lib/i18n'

const CLOUDFLARE_STACK = [
  'Vite 8 + React 19 + React Router 7',
  'Cloudflare Workers + Static Assets (0 reqs)',
  'Hono 4 Bilingual /api/brief',
  'SIXTY_S_API Service Binding + BBC/NPR RSS',
  '3-Tier Cache (Edge Cache API + HTTP + localStorage)',
  'Tailwind CSS 4 (Zen Editorial Paper)',
  'Web Speech Bilingual Voice Guidance',
  'Chin-Tuck & Scapular Form Animations',
  'Web Audio API Zero-Asset Chimes',
  'Document Picture-in-Picture Companion',
  'Pure CSS Compositor Stage + Zero-Clip Math',
  'Native <dialog> & <details> UI',
  'TypeScript 6 + Vitest + workerd Tests',
]

export function AboutClient() {
  const { t, language } = useI18n()

  const rows =
    language === 'zh'
      ? [
          {
            dim: t('aboutRowFramework'),
            v1: 'Next.js 16 App Router',
            v2: 'Vite 8 SPA + Hono Worker',
            v3: 'Next.js 16 Standalone (SSR)',
          },
          {
            dim: t('aboutRowHost'),
            v1: 'Vercel Hobby',
            v2: 'Cloudflare Workers Free Plan',
            v3: 'Google Cloud Run (Node 24)',
          },
          {
            dim: t('aboutRowData'),
            v1: 'Server Actions + Edge',
            v2: '静态资源 0 请求 + 60s Service Binding + 三级缓存',
            v3: 'Cloud Run 内存缓存 + /api/brief',
          },
          {
            dim: t('aboutRowStorage'),
            v1: 'Upstash Redis',
            v2: '纯浏览器 localStorage（零账号 / 零数据库）',
            v3: 'localStorage + 可选 Firestore',
          },
        ]
      : [
          {
            dim: t('aboutRowFramework'),
            v1: 'Next.js 16 App Router',
            v2: 'Vite 8 SPA + Hono Worker',
            v3: 'Next.js 16 Standalone (SSR)',
          },
          {
            dim: t('aboutRowHost'),
            v1: 'Vercel Hobby',
            v2: 'Cloudflare Workers Free Plan',
            v3: 'Google Cloud Run (Node 24)',
          },
          {
            dim: t('aboutRowData'),
            v1: 'Server Actions + Edge',
            v2: '0-req Static Assets + 60s Service Binding + 3-tier cache',
            v3: 'Cloud Run RAM cache + /api/brief',
          },
          {
            dim: t('aboutRowStorage'),
            v1: 'Upstash Redis',
            v2: 'Browser localStorage only (zero login / zero DB)',
            v3: 'localStorage + optional Firestore',
          },
        ]

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-[hsl(var(--border)/0.9)] bg-[hsl(var(--card))] px-6 py-8 text-center shadow-[var(--shadow-md)] sm:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-56 w-80 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,hsl(var(--primary)/0.14),transparent_70%)]"
        />
        <div className="relative space-y-3">
          <Badge variant="default" className="px-3 py-1">
            {t('aboutBadge')}
          </Badge>
          <h1 className="shn-heading-balance text-3xl font-bold tracking-[-0.015em] sm:text-4xl">
            {t('aboutTitle')}
          </h1>
          <p className="shn-reading-pretty mx-auto max-w-2xl text-base leading-[1.7] text-[hsl(var(--muted-foreground))]">
            {t('aboutLead')}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[hsl(var(--primary))] px-4 py-2 text-xs font-semibold text-[hsl(var(--primary-foreground))] shadow-[var(--shadow-sm)] transition-opacity hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('navBreak')}</span>
            </Link>
            <Link
              to="/guide"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-subtle))] px-4 py-2 text-xs font-semibold text-[hsl(var(--foreground))] transition-colors hover:border-[hsl(var(--primary)/0.45)] hover:text-[hsl(var(--primary))]"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('navGuide')}</span>
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="shn-card-lift hover:shadow-[var(--shadow-md)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-base">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--primary)/0.12)] text-[hsl(var(--primary))]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              {t('aboutCard1Title')}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
            {t('aboutCard1Body')}
          </CardContent>
        </Card>

        <Card className="shn-card-lift hover:shadow-[var(--shadow-md)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-base">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--secondary)/0.12)] text-[hsl(var(--secondary))]">
                <Cloud className="h-4 w-4" aria-hidden="true" />
              </span>
              {t('aboutCard2Title')}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
            {t('aboutCard2Body')}
          </CardContent>
        </Card>

        <Card className="shn-card-lift hover:shadow-[var(--shadow-md)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-base">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--primary)/0.12)] text-[hsl(var(--primary))]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              {t('aboutCard3Title')}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
            {t('aboutCard3Body')}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-[var(--shadow-md)]">
        <CardHeader>
          <CardTitle>{t('aboutCompareTitle')}</CardTitle>
          <CardDescription>{t('aboutCompareDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]">
                <th className="py-3 pr-4 font-medium">{t('aboutColDim')}</th>
                <th className="py-3 pr-4 font-medium">{t('aboutColV1')}</th>
                <th className="rounded-t-xl bg-[hsl(var(--primary)/0.08)] px-3 py-3 font-semibold text-[hsl(var(--primary))]">
                  {t('aboutColV2')}
                </th>
                <th className="py-3 pl-4 font-medium">{t('aboutColV3')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[hsl(var(--border))]">
              {rows.map((row) => (
                <tr key={row.dim}>
                  <td className="py-3 pr-4 font-medium">{row.dim}</td>
                  <td className="py-3 pr-4 text-[hsl(var(--muted-foreground))]">{row.v1}</td>
                  <td className="bg-[hsl(var(--primary)/0.04)] px-3 py-3 font-medium text-[hsl(var(--foreground))]">
                    {row.v2}
                  </td>
                  <td className="py-3 pl-4 text-[hsl(var(--muted-foreground))]">{row.v3}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card className="shadow-[var(--shadow-md)]">
        <CardHeader>
          <CardTitle>{t('aboutStackTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {CLOUDFLARE_STACK.map((item) => (
            <Badge key={item} variant="secondary" className="px-3 py-1 text-xs">
              {item}
            </Badge>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
