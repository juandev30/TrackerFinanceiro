import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthlyPoint } from '@/types'
import { formatCompact } from '@/utils/format'
import { axisProps, ChartLegend, ChartTooltip } from './ChartTooltip'

const axis = { ...axisProps, tick: { fill: 'var(--subtle)', fontSize: 11 } } as const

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
      <div style={{ height }} className="mt-4 -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={4} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 4" />
            <XAxis dataKey="label" {...axis} dy={6} />
            <YAxis {...axis} width={48} tickFormatter={formatCompact} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--surface-2)', opacity: 0.6, radius: 12 }} />
            <Bar dataKey="income" name="Receitas" fill="var(--income)" radius={[999, 999, 0, 0]} maxBarSize={20} />
            <Bar dataKey="expense" name="Despesas" fill="var(--expense)" radius={[999, 999, 0, 0]} maxBarSize={20} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
