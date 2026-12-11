import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCompact } from '@/utils/format'
import { axisProps, ChartTooltip } from './ChartTooltip'

interface Props {
  data: object[]
  xKey: string
  yKey: string
  name: string
  height?: number
  xFormatter?: (value: string) => string
  labelFormatter?: (label: string) => string
}

/** Série única de saldo (área), sem legenda: o título do card identifica a série. */
export function BalanceChart({ data, xKey, yKey, name, height = 240, xFormatter, labelFormatter }: Props) {
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id={`grad-${yKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--income)" stopOpacity={0.25} />
              <stop offset="100%" stopColor="var(--income)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey={xKey} {...axisProps} tickFormatter={xFormatter} minTickGap={16} />
          <YAxis {...axisProps} width={48} tickFormatter={formatCompact} />
          <ReferenceLine y={0} stroke="var(--axis)" />
          <Tooltip
            content={<ChartTooltip labelFormatter={labelFormatter} />}
            cursor={{ stroke: 'var(--axis)', strokeDasharray: '3 3' }}
          />
          <Area
            type="monotone"
            dataKey={yKey}
            name={name}
            stroke="var(--income)"
            strokeWidth={2}
            fill={`url(#grad-${yKey})`}
            activeDot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
