import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/src/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors',
  {
    variants: {
      variant: {
        default:
          'border border-[hsl(var(--primary)/0.2)] bg-[hsl(var(--primary)/0.11)] text-[hsl(var(--primary))]',
        secondary:
          'border border-transparent bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]',
        warning: 'border border-amber-500/25 bg-amber-500/12 text-amber-800 dark:text-amber-200',
        destructive:
          'border border-[hsl(var(--destructive)/0.25)] bg-[hsl(var(--destructive)/0.12)] text-[hsl(var(--destructive))]',
        outline:
          'border border-[hsl(var(--border))] bg-[hsl(var(--card)/0.8)] text-[hsl(var(--foreground))]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />
}
