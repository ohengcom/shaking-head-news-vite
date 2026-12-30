import { Link } from 'react-router-dom'
import { AlertTriangle, BookOpen, ExternalLink, ShieldCheck, Wind } from 'lucide-react'
import { EXERCISE_BY_ID, getSourcesByIds, type ExerciseId } from '@/src/data/authority-exercises'
import { Badge } from '@/src/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog'
import type { Language } from '@/src/types/brief'

interface SourceCitationDialogProps {
  exerciseId: ExerciseId
  language: Language
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SourceCitationDialog({
  exerciseId,
  language,
  open,
  onOpenChange,
}: SourceCitationDialogProps) {
  const exercise = EXERCISE_BY_ID[exerciseId]
  const sources = getSourcesByIds(exercise.sourceIds)
  const isZh = language === 'zh'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85vh] max-w-lg overflow-y-auto"
        closeLabel={isZh ? '关闭权威来源弹窗' : 'Close citation dialog'}
      >
        <DialogHeader>
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <Badge variant="default" className="gap-1">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              {exercise.categoryLabel[language]}
            </Badge>
            <Badge variant="secondary">
              {isZh
                ? `指南保持 ${exercise.guidelineHoldSeconds[0]}–${exercise.guidelineHoldSeconds[1]} 秒`
                : `Guideline hold: ${exercise.guidelineHoldSeconds[0]}–${exercise.guidelineHoldSeconds[1]}s`}
            </Badge>
          </div>
          <DialogTitle className="text-lg">{exercise.name[language]}</DialogTitle>
          <DialogDescription>{exercise.target[language]}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-subtle)/0.65)] p-3.5">
            <div className="mb-1 text-xs font-semibold text-[hsl(var(--primary))]">
              {isZh ? '剂量与呼吸节奏' : 'Dosing & Breathing'}
            </div>
            <p className="leading-relaxed text-[hsl(var(--foreground))]">
              {exercise.guidelineHoldDetail[language]}
            </p>
            <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">
              <Wind
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[hsl(var(--secondary))]"
                aria-hidden="true"
              />
              <span>{exercise.breathing[language]}</span>
            </p>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold text-[hsl(var(--foreground))]">
              {isZh ? '最容易做错的地方（注意避开）' : 'Common Mistakes to Avoid'}
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">
              {exercise.commonMistakes[language].map((mistake) => (
                <li key={mistake} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                    aria-hidden="true"
                  />
                  <span>{mistake}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 text-xs leading-relaxed text-[hsl(var(--foreground))]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isZh ? '何时立即停止' : 'Stop Immediately If'}</span>
            </div>
            <p>{exercise.stopIf[language]}</p>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold text-[hsl(var(--foreground))]">
              {isZh ? '官方权威出处（点击核验原文）' : 'Official Verified Sources'}
            </div>
            <ul className="space-y-2">
              {sources.map((src) => (
                <li key={src.id}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start justify-between gap-2 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-3 py-2.5 text-xs transition-colors hover:border-[hsl(var(--primary)/0.45)] hover:bg-[hsl(var(--primary)/0.04)]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[hsl(var(--foreground))] group-hover:text-[hsl(var(--primary))]">
                        {src.org[language]}
                      </div>
                      <div className="mt-0.5 text-[hsl(var(--muted-foreground))]">{src.title}</div>
                    </div>
                    <ExternalLink
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[hsl(var(--muted-foreground))] group-hover:text-[hsl(var(--primary))]"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between border-t border-[hsl(var(--border))] pt-3 text-xs">
            <span className="text-[hsl(var(--muted-foreground))]">
              {isZh
                ? '非医疗诊断 · 仅作日常微休息参考'
                : 'General wellness reference · Not medical advice'}
            </span>
            <Link
              to="/guide"
              onClick={() => onOpenChange(false)}
              className="inline-flex items-center gap-1 font-semibold text-[hsl(var(--primary))] hover:underline"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isZh ? '完整科学指南' : 'Full Guide'}</span>
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
