import { Link } from 'react-router-dom'
import {
  AlertOctagon,
  ArrowLeft,
  Ban,
  BookOpen,
  ChevronDown,
  ExternalLink,
  MonitorCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wind,
} from 'lucide-react'
import {
  AUTHORITY_EXERCISES,
  AVOID_MOVEMENTS,
  DISCLAIMER,
  ERGONOMIC_CHECKLIST,
  RED_FLAGS,
  SCIENCE_PRINCIPLES,
  SCREEN_TILT_EVIDENCE_NOTE,
  getAllBibliographyList,
  getSourcesByIds,
} from '@/src/data/authority-exercises'
import { Badge } from '@/src/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card'
import { useI18n } from '@/src/lib/i18n'

export function ScienceGuideClient() {
  const { language } = useI18n()
  const isZh = language === 'zh'
  const bibliography = getAllBibliographyList()
  const redFlagSources = getSourcesByIds(RED_FLAGS.sourceIds)

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[hsl(var(--border)/0.9)] bg-[hsl(var(--card))] px-6 py-8 shadow-[var(--shadow-md)] sm:px-8 sm:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-8 h-60 w-80 rounded-full bg-[radial-gradient(circle,hsl(var(--primary)/0.14),transparent_70%)]"
        />
        <div className="relative space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge variant="default" className="gap-1.5 px-3 py-1">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {isZh
                ? '循证健康参考 · 公开官方指南溯源'
                : 'Evidence-Based Reference · Verified Public Sources'}
            </Badge>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-subtle))] px-3.5 py-1.5 text-xs font-semibold text-[hsl(var(--foreground))] transition-colors hover:border-[hsl(var(--primary)/0.45)] hover:text-[hsl(var(--primary))]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isZh ? '返回开始 3 分钟放松' : 'Back to 3-Min Break'}</span>
            </Link>
          </div>

          <h1 className="shn-heading-balance text-3xl font-bold tracking-[-0.015em] sm:text-4xl">
            {isZh ? '科学放松指南' : 'The Science Behind Shaking Head News'}
          </h1>
          <p className="shn-reading-pretty max-w-3xl text-sm leading-[1.7] text-[hsl(var(--muted-foreground))] sm:text-base">
            {isZh
              ? '每一个动作、保持秒数、以及我们刻意排除的高风险动作，均来自 Mayo Clinic、Cleveland Clinic、NHS 物理治疗手册、AOA、OSHA、Cochrane 与 JOSPT 等公开权威机构指南。我们追求温和、诚实与可核验，绝不制造颈椎焦虑。'
              : 'Every drill, hold duration, and intentional exclusion in this app is grounded in public guidance from Mayo Clinic, Cleveland Clinic, NHS physiotherapy leaflets, AOA, OSHA, Cochrane, and JOSPT. Calm, honest, verifiable—never scare tactics.'}
          </p>
        </div>
      </section>

      {/* 1. Core Principles */}
      <section aria-labelledby="guide-principles" className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[hsl(var(--primary))]" aria-hidden="true" />
          <h2 id="guide-principles" className="text-xl font-bold tracking-tight">
            {isZh ? '一、我们的 4 条科学设计原则' : '1. Four Evidence-Based Design Principles'}
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {SCIENCE_PRINCIPLES.map((principle) => {
            const sources = getSourcesByIds(principle.sourceIds)
            return (
              <Card key={principle.id} className="shn-card-lift">
                <CardHeader className="pb-2">
                  <Badge variant="secondary" className="mb-1.5 w-fit text-[11px]">
                    {principle.badge[language]}
                  </Badge>
                  <CardTitle className="text-base leading-snug">
                    {principle.title[language]}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
                  <p>{principle.body[language]}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {sources.map((src) => (
                      <a
                        key={src.id}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--surface-subtle)/0.7)] px-2 py-0.5 text-[11px] font-medium text-[hsl(var(--foreground))] transition-colors hover:border-[hsl(var(--primary)/0.45)] hover:text-[hsl(var(--primary))]"
                      >
                        <span>{src.shortOrg[language]}</span>
                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>

        <div className="rounded-2xl border border-[hsl(var(--secondary)/0.25)] bg-[hsl(var(--secondary)/0.06)] p-4 text-xs leading-relaxed text-[hsl(var(--foreground))] sm:text-sm">
          <strong className="font-semibold text-[hsl(var(--secondary))]">
            {isZh
              ? '关于“0° 水平读 vs 10°–45° 侧倾读”的实验边界：'
              : 'On 0° Level vs. 10°–45° Side-Tilt Reading: '}
          </strong>
          {SCREEN_TILT_EVIDENCE_NOTE[language]}
        </div>
      </section>

      {/* 2. What We Intentionally Avoid */}
      <section aria-labelledby="guide-avoid" className="space-y-4">
        <div className="flex items-center gap-2">
          <Ban className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <h2 id="guide-avoid" className="text-xl font-bold tracking-tight">
            {isZh
              ? '二、我们刻意不做的 4 类动作（安全红线）'
              : '2. Four Movements We Intentionally Exclude'}
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {AVOID_MOVEMENTS.map((item) => {
            const sources = getSourcesByIds(item.sourceIds)
            return (
              <Card
                key={item.id}
                className="border-amber-500/30 bg-amber-500/[0.03] shadow-[var(--shadow-sm)]"
              >
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-start gap-2 text-base text-[hsl(var(--foreground))]">
                    <ShieldAlert
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <span>{item.name[language]}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
                  <p>{item.why[language]}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {sources.map((src) => (
                      <a
                        key={src.id}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-[hsl(var(--card))] px-2 py-0.5 text-[11px] font-medium text-[hsl(var(--foreground))] hover:text-[hsl(var(--primary))]"
                      >
                        <span>{src.shortOrg[language]}</span>
                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>

      {/* 3. Red Flags */}
      <section
        id="red-flags"
        aria-labelledby="guide-red-flags"
        className="scroll-mt-24 rounded-3xl border border-rose-500/30 bg-rose-500/[0.04] p-6 shadow-[var(--shadow-sm)]"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <AlertOctagon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-3">
            <div>
              <h2 id="guide-red-flags" className="text-lg font-bold tracking-tight sm:text-xl">
                {RED_FLAGS.title[language]}
              </h2>
              <p className="mt-1 text-sm text-[hsl(var(--muted-foreground))]">
                {RED_FLAGS.lead[language]}
              </p>
            </div>
            <ul className="space-y-2 text-sm leading-relaxed text-[hsl(var(--foreground))]">
              {RED_FLAGS.items[language].map((flag) => (
                <li key={flag} className="flex items-start gap-2.5">
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500"
                    aria-hidden="true"
                  />
                  <span>{flag}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="text-[hsl(var(--muted-foreground))]">
                {isZh ? '红旗症状依据：' : 'Red-flag guidance sources:'}
              </span>
              {redFlagSources.map((src) => (
                <a
                  key={src.id}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/25 bg-[hsl(var(--card))] px-2.5 py-1 font-medium text-[hsl(var(--foreground))] hover:text-[hsl(var(--primary))]"
                >
                  <span>{src.org[language]}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Workstation Ergonomics Self-Check */}
      <section aria-labelledby="guide-ergo" className="space-y-4">
        <div className="flex items-center gap-2">
          <MonitorCheck className="h-5 w-5 text-[hsl(var(--secondary))]" aria-hidden="true" />
          <h2 id="guide-ergo" className="text-xl font-bold tracking-tight">
            {isZh
              ? '三、桌面工位人体工学自检（OSHA & AOA）'
              : '3. Desk Ergonomics Self-Check (OSHA & AOA)'}
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ERGONOMIC_CHECKLIST.map((item) => (
            <Card key={item.id} className="shn-card-lift">
              <CardHeader className="pb-2">
                <div className="shn-num text-sm font-semibold text-[hsl(var(--primary))]">
                  {item.metric[language]}
                </div>
                <CardTitle className="text-base">{item.title[language]}</CardTitle>
              </CardHeader>
              <CardContent className="shn-reading-pretty text-xs leading-[1.65] text-[hsl(var(--muted-foreground))]">
                {item.detail[language]}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 5. Full Exercise Library Accordion */}
      <section aria-labelledby="guide-exercises" className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[hsl(var(--primary))]" aria-hidden="true" />
          <h2 id="guide-exercises" className="text-xl font-bold tracking-tight">
            {isZh
              ? '四、全部 7 个权威动作详解（可同时展开对照）'
              : '4. Complete 7-Exercise Reference Library'}
          </h2>
        </div>

        <div className="space-y-3">
          {AUTHORITY_EXERCISES.map((ex, idx) => {
            const sources = getSourcesByIds(ex.sourceIds)
            return (
              <details
                key={ex.id}
                open={idx < 2}
                className="shn-details-accordion group rounded-2xl border border-[hsl(var(--border)/0.9)] bg-[hsl(var(--card))] shadow-[var(--shadow-sm)]"
              >
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-5 py-4 select-none">
                  <div className="flex items-center gap-2.5">
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-[hsl(var(--primary))] transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-[hsl(var(--foreground))] sm:text-base">
                      {ex.name[language]}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary" className="text-xs">
                      {ex.categoryLabel[language]}
                    </Badge>
                    <Badge variant="outline" className="shn-num text-xs">
                      {ex.guidelineHoldSeconds[0] === ex.guidelineHoldSeconds[1]
                        ? `${ex.guidelineHoldSeconds[0]}s`
                        : `${ex.guidelineHoldSeconds[0]}–${ex.guidelineHoldSeconds[1]}s`}
                    </Badge>
                  </div>
                </summary>

                <div className="space-y-4 border-t border-[hsl(var(--border)/0.75)] px-5 py-4 text-sm">
                  <p className="shn-reading-pretty font-medium text-[hsl(var(--foreground))]">
                    {ex.target[language]}
                  </p>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2 rounded-xl bg-[hsl(var(--surface-subtle)/0.65)] p-3.5">
                      <div className="text-xs font-semibold text-[hsl(var(--primary))]">
                        {isZh ? '起始姿势与标准步骤' : 'Starting Posture & Steps'}
                      </div>
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">
                        {ex.start[language]}
                      </p>
                      <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[hsl(var(--foreground))]">
                        {ex.steps[language].map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>

                    <div className="space-y-3 rounded-xl bg-[hsl(var(--surface-subtle)/0.65)] p-3.5 text-xs leading-relaxed">
                      <div>
                        <div className="mb-1 font-semibold text-[hsl(var(--foreground))]">
                          {isZh ? '指南剂量与本应用配方' : 'Guideline vs. Micro-Break Dose'}
                        </div>
                        <p className="text-[hsl(var(--muted-foreground))]">
                          {ex.guidelineHoldDetail[language]}
                        </p>
                        <p className="mt-1 text-[hsl(var(--foreground))]">
                          {ex.routineDoseNote[language]}
                        </p>
                      </div>

                      <div className="flex items-start gap-1.5 text-[hsl(var(--muted-foreground))]">
                        <Wind
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[hsl(var(--secondary))]"
                          aria-hidden="true"
                        />
                        <span>{ex.breathing[language]}</span>
                      </div>

                      <div>
                        <div className="mb-1 font-semibold text-amber-700 dark:text-amber-400">
                          {isZh ? '常见错误' : 'Common Mistakes'}
                        </div>
                        <ul className="list-disc space-y-1 pl-4 text-[hsl(var(--muted-foreground))]">
                          {ex.commonMistakes[language].map((m) => (
                            <li key={m}>{m}</li>
                          ))}
                        </ul>
                      </div>

                      <p className="font-medium text-rose-700 dark:text-rose-400">
                        {isZh ? '停止条件：' : 'Stop if: '}
                        {ex.stopIf[language]}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span className="font-medium text-[hsl(var(--muted-foreground))]">
                      {isZh ? '出处核验：' : 'Sources:'}
                    </span>
                    {sources.map((src) => (
                      <a
                        key={src.id}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[hsl(var(--border))] px-2.5 py-1 font-medium text-[hsl(var(--foreground))] transition-colors hover:border-[hsl(var(--primary)/0.45)] hover:text-[hsl(var(--primary))]"
                      >
                        <span>{src.org[language]}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              </details>
            )
          })}
        </div>
      </section>

      {/* 6. Full Verified Bibliography */}
      <section aria-labelledby="guide-bib" className="space-y-4">
        <Card className="shadow-[var(--shadow-md)]">
          <CardHeader>
            <CardTitle id="guide-bib">
              {isZh ? '五、完整官方参考文献目录' : '5. Complete Verified Bibliography'}
            </CardTitle>
            <CardDescription>
              {isZh
                ? `共收录 ${bibliography.length} 篇经核验的公开指南与同行评审文献（全部使用 HTTPS 官方外链）。`
                : `${bibliography.length} verified public clinical guidelines and peer-reviewed studies (strict HTTPS links).`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="divide-y divide-[hsl(var(--border)/0.75)] text-sm">
              {bibliography.map((item, index) => (
                <li
                  key={item.id}
                  className="shn-deferred-item flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="shn-num text-xs font-semibold text-[hsl(var(--primary))]">
                        [{index + 1}]
                      </span>
                      <span className="font-semibold text-[hsl(var(--foreground))]">
                        {item.org[language]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">
                      {item.title}
                    </p>
                    {item.verifiedNote && (
                      <p className="mt-0.5 text-xs text-[hsl(var(--primary))]">
                        {item.verifiedNote[language]}
                      </p>
                    )}
                  </div>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 self-start rounded-xl border border-[hsl(var(--border))] px-3 py-1.5 text-xs font-semibold text-[hsl(var(--foreground))] transition-colors hover:border-[hsl(var(--primary)/0.45)] hover:text-[hsl(var(--primary))] sm:self-center"
                  >
                    <span>{isZh ? '查看原文' : 'Open Source'}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </section>

      <p className="text-center text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">
        {DISCLAIMER[language]}
      </p>
    </div>
  )
}
