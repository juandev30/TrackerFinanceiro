import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Badge, Card, Skeleton } from '@/components/ui/Card'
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
  /** Card de destaque (fundo lime). Use em no máximo um card por área. */
  hero?: boolean
}

export function StatCard({
  label,
  value,
  icon: Icon,
  changePct,
  higherIsBetter = true,
  hint,
  valueTone = 'default',
  hero = false,
}: StatCardProps) {
  const hasChange = changePct !== undefined
  const positive = changePct != null && changePct > 0
  const good = changePct != null && changePct !== 0 && positive === higherIsBetter
  const tone = hero
    ? 'text-on-accent'
    : valueTone === 'auto'
      ? value < 0
        ? 'text-expense-text'
        : 'text-fg'
      : valueTone === 'income'
        ? 'text-income-text'
        : valueTone === 'expense'
          ? 'text-expense-text'
          : 'text-fg'

  const footnote = hero ? 'text-on-accent/65' : 'text-subtle'
  const arrow = positive ? <ArrowUpRight className="size-3" /> : changePct != null && changePct < 0 ? <ArrowDownRight className="size-3" /> : null

  return (
    <Card
      className={cn(
        'p-5 transition-colors',
        hero ? 'border-transparent bg-accent text-on-accent shadow-glow' : 'hover:border-border-strong',
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-full',
            hero ? 'bg-on-accent/10 text-on-accent' : 'bg-surface-2 text-muted',
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
        <span className={cn('text-[13px] font-medium', hero ? 'text-on-accent/75' : 'text-muted')}>{label}</span>
      </div>
      <p className={cn('mt-4 text-[26px] leading-8 font-semibold tracking-tight tabular', tone)}>{formatCurrency(value)}</p>
      <div className="mt-3 flex h-[22px] items-center gap-2 text-xs">
        {hasChange &&
          (changePct == null ? (
            <span className={footnote}>Sem dados do mês anterior</span>
          ) : (
            <>
              {hero ? (
                <span className="tabular inline-flex h-[22px] items-center gap-1 rounded-full bg-on-accent/10 px-2 text-[11px] font-semibold text-on-accent">
                  {arrow}
                  {formatSignedPercent(changePct)}
                </span>
              ) : (
                <Badge tone={changePct === 0 ? 'neutral' : good ? 'income' : 'expense'}>
                  {arrow}
                  {formatSignedPercent(changePct)}
                </Badge>
              )}
              <span className={footnote}>vs. mês anterior</span>
            </>
          ))}
        {!hasChange && hint && <span className={footnote}>{hint}</span>}
      </div>
    </Card>
  )
}

export function StatCardSkeleton() {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2.5">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="mt-4 h-8 w-36" />
      <Skeleton className="mt-3 h-[22px] w-28 rounded-full" />
    </Card>
  )
}
