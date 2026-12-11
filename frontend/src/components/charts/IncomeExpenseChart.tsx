import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthlyPoint } from '@/types'
import { formatCompact } from '@/utils/format'
import { axisProps, ChartLegend, ChartTooltip } from './ChartTooltip'

/** Receitas x despesas por mês (barras agrupadas, um único eixo). */
export function IncomeExpenseChart({ data, height = 260 }: { data: MonthlyPoint[]; height?: number }) {
  return (
    <div>
      <ChartLegend
        items={[
          { label: 'Receitas', color: 'var(--income)' },
          { label: 'Despesas', color: 'var(--expense)' },
        ]}
      />
      <div style={{ height }} className="mt-3 -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis {...axisProps} width={48} tickFormatter={formatCompact} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--surface-2)', opacity: 0.6 }} />
            <Bar dataKey="income" name="Receitas" fill="var(--income)" radius={[4, 4, 0, 0]} maxBarSize={22} />
            <Bar dataKey="expense" name="Despesas" fill="var(--expense)" radius={[4, 4, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
