import { AlertTriangle, CheckCircle2, Info, Lightbulb, OctagonAlert, Repeat, CalendarDays, type LucideIcon } from 'lucide-react'
import type { Insight } from '@/types'
import { cn } from '@/utils/cn'

const severityStyle: Record<Insight['severity'], { icon: LucideIcon; label: string; className: string }> = {
  info: { icon: Info, label: 'Informação', className: 'text-sky-600 dark:text-sky-400 bg-sky-500/10' },
  positive: { icon: CheckCircle2, label: 'Positivo', className: 'text-income-text bg-income/10' },
  warning: { icon: AlertTriangle, label: 'Atenção', className: 'text-amber-600 dark:text-amber-400 bg-amber-500/10' },
  danger: { icon: OctagonAlert, label: 'Alerta', className: 'text-expense-text bg-expense/10' },
}

const kindIcon: Partial<Record<string, LucideIcon>> = {
  saving_tip: Lightbulb,
  recurring: Repeat,
  pattern: CalendarDays,
}

export function InsightCard({ insight, compact = false }: { insight: Insight; compact?: boolean }) {
  const style = severityStyle[insight.severity]
  const Icon = (insight.severity === 'info' && kindIcon[insight.kind]) || style.icon
  return (
    <div className={cn('flex gap-3', compact ? 'py-3' : 'rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong')}>
      <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', style.className)}>
        <Icon className="size-4" aria-label={style.label} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium">{insight.title}</p>
        <p className={cn('mt-0.5 text-sm leading-6 text-muted', compact && 'line-clamp-2')}>{insight.message}</p>
      </div>
    </div>
  )
}
