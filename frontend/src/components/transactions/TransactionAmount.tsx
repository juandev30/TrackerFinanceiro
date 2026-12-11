import type { TransactionType } from '@/types'
import { formatCurrency } from '@/utils/format'
import { cn } from '@/utils/cn'

export function TransactionAmount({ type, amount, className }: { type: TransactionType; amount: number; className?: string }) {
  return (
    <span className={cn('font-semibold whitespace-nowrap tabular', type === 'income' ? 'text-income-text' : 'text-fg', className)}>
      {type === 'income' ? '+ ' : '− '}
      {formatCurrency(amount)}
    </span>
  )
}
