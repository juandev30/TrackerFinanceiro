import { AlertTriangle, CheckCircle2, Info, Lightbulb, OctagonAlert, Repeat, CalendarDays, type LucideIcon } from 'lucide-react'
import type { Insight } from '@/types'
import { cn } from '@/utils/cn'

const severityStyle: Record<Insight['severity'], { icon: LucideIcon; label: string; className: string }> = {
  info: { icon: Info, label: 'Informação', className: 'bg-surface-3 text-info' },
  positive: { icon: CheckCircle2, label: 'Positivo', className: 'bg-accent-soft text-accent-text' },
  warning: { icon: AlertTriangle, label: 'Atenção', className: 'bg-warning-soft text-warning-text' },
  danger: { icon: OctagonAlert, label: 'Alerta', className: 'bg-expense-soft text-expense-text' },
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
    <div
      className={cn(
        'flex gap-3',
        compact ? 'py-3.5' : 'rounded-3xl border border-border bg-surface p-5 shadow-card transition-colors hover:border-border-strong',
      )}
    >
      <div className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', style.className)}>
        <Icon className="size-4" aria-label={style.label} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{insight.title}</p>
        <p className={cn('mt-0.5 text-sm leading-6 text-muted', compact && 'line-clamp-2')}>{insight.message}</p>
      </div>
    </div>
  )
}
