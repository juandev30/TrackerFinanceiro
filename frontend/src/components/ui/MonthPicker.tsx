import { ChevronLeft, ChevronRight } from 'lucide-react'
import { currentMonth, formatMonthLong, shiftMonth } from '@/utils/format'

export function MonthPicker({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const isCurrent = value === currentMonth()
  return (
    <div className="inline-flex h-10 items-center rounded-full border border-border bg-surface-2">
      <button
        onClick={() => onChange(shiftMonth(value, -1))}
        className="flex h-full items-center px-2 text-muted transition hover:text-fg"
        aria-label="Mês anterior"
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="min-w-36 px-1 text-center text-sm font-medium tabular" aria-live="polite">
        {formatMonthLong(value)}
      </span>
      <button
        onClick={() => onChange(shiftMonth(value, 1))}
        className="flex h-full items-center px-2 text-muted transition hover:text-fg"
        aria-label="Próximo mês"
      >
        <ChevronRight className="size-4" />
      </button>
      {!isCurrent && (
        <button
          onClick={() => onChange(currentMonth())}
          className="h-full border-l border-border px-3 text-xs text-muted transition hover:text-fg"
        >
          Hoje
        </button>
      )}
    </div>
  )
}
