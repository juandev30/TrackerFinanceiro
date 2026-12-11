import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { CategoryTotal } from '@/types'
import { formatCurrency, formatPercent } from '@/utils/format'
import { ChartTooltip } from './ChartTooltip'

const MAX_SLICES = 6

/** Agrupa categorias além das 6 maiores em "Demais" (cor neutra) para manter a leitura. */
function fold(data: CategoryTotal[]): CategoryTotal[] {
  if (data.length <= MAX_SLICES + 1) return data
  const head = data.slice(0, MAX_SLICES)
  const rest = data.slice(MAX_SLICES)
  return [
    ...head,
    {
      category_id: '__rest__',
      name: `Demais (${rest.length})`,
      color: 'var(--chart-muted)',
      icon: 'tag',
      total: rest.reduce((s, c) => s + c.total, 0),
      percentage: Math.round(rest.reduce((s, c) => s + c.percentage, 0) * 10) / 10,
      count: rest.reduce((s, c) => s + c.count, 0),
    },
  ]
}

/** Distribuição de despesas por categoria: rosca + lista (a lista funciona como legenda e tabela). */
export function CategoryDonut({ data }: { data: CategoryTotal[] }) {
  const slices = fold(data)
  const total = data.reduce((s, c) => s + c.total, 0)
  return (
    <div className="@container">
    <div className="flex flex-col items-center gap-5 @md:flex-row @md:items-center">
      <div className="relative size-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="total"
              nameKey="name"
              innerRadius="78%"
              outerRadius="100%"
              stroke="var(--surface)"
              strokeWidth={2}
              paddingAngle={1}
              cornerRadius={4}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            >
              {slices.map((c) => (
                <Cell key={c.category_id} fill={c.color} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] text-subtle">Total</span>
          <span className="mt-0.5 text-base font-semibold tracking-tight tabular">{formatCurrency(total)}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1">
        {slices.map((c) => (
          <li key={c.category_id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm transition-colors hover:bg-surface-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-muted">{c.name}</span>
            <span className="text-[11px] text-subtle tabular">{formatPercent(c.percentage)}</span>
            <span className="w-24 text-right font-semibold tabular">{formatCurrency(c.total)}</span>
          </li>
        ))}
      </ul>
    </div>
    </div>
  )
}
