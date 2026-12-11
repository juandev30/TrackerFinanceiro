import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Card, Skeleton } from '@/components/ui/Card'
import { formatCurrency, formatSignedPercent } from '@/utils/format'
import { cn } from '@/utils/cn'

interface StatCardProps {
  label: string
  value: number
  icon: LucideIcon
  changePct?: number | null
  /** Se o aumento é bom (receitas/economia) ou ruim (despesas) */
  higherIsBetter?: boolean
  hint?: string
  valueTone?: 'default' | 'income' | 'expense' | 'auto'
}

export function StatCard({ label, value, icon: Icon, changePct, higherIsBetter = true, hint, valueTone = 'default' }: StatCardProps) {
  const hasChange = changePct !== undefined
  const positive = changePct != null && changePct > 0
  const good = changePct != null && changePct !== 0 && positive === higherIsBetter
  const tone =
    valueTone === 'auto' ? (value < 0 ? 'text-expense-text' : 'text-fg') : valueTone === 'income' ? 'text-income-text' : valueTone === 'expense' ? 'text-expense-text' : 'text-fg'

  return (
    <Card className="p-5 transition-colors hover:border-border-strong">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted">{label}</span>
        <Icon className="size-4 text-subtle" aria-hidden />
      </div>
      <p className={cn('mt-3 text-2xl font-semibold tracking-tight tabular', tone)}>{formatCurrency(value)}</p>
      <div className="mt-2 flex h-5 items-center gap-1.5 text-xs">
        {hasChange &&
          (changePct == null ? (
            <span className="text-subtle">Sem dados do mês anterior</span>
          ) : (
            <>
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-medium tabular',
                  changePct === 0 ? 'text-muted' : good ? 'bg-income/10 text-income-text' : 'bg-expense/10 text-expense-text',
                )}
              >
                {positive ? <ArrowUpRight className="size-3" /> : changePct < 0 ? <ArrowDownRight className="size-3" /> : null}
                {formatSignedPercent(changePct)}
              </span>
              <span className="text-subtle">vs. mês anterior</span>
            </>
          ))}
        {!hasChange && hint && <span className="text-subtle">{hint}</span>}
      </div>
    </Card>
  )
}

export function StatCardSkeleton() {
  return (
    <Card className="p-5">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-4 h-7 w-36" />
      <Skeleton className="mt-3 h-3 w-28" />
    </Card>
  )
}
