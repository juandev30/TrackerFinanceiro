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

const axis = { ...axisProps, tick: { fill: 'var(--subtle)', fontSize: 11 } } as const

/** Série única de saldo (linha + área sutil), sem legenda: o título do card identifica a série. */
export function BalanceChart({ data, xKey, yKey, name, height = 240, xFormatter, labelFormatter }: Props) {
  // --income é o lime do acento no tema escuro e um verde legível no tema claro.
  const color = 'var(--income)'
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id={`grad-${yKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.14} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 4" />
          <XAxis dataKey={xKey} {...axis} tickFormatter={xFormatter} minTickGap={16} dy={6} />
          <YAxis {...axis} width={48} tickFormatter={formatCompact} />
          <ReferenceLine y={0} stroke="var(--axis)" strokeOpacity={0.6} />
          <Tooltip
            content={<ChartTooltip labelFormatter={labelFormatter} />}
            cursor={{ stroke: 'var(--axis)', strokeDasharray: '3 3' }}
          />
          <Area
            type="monotone"
            dataKey={yKey}
            name={name}
            stroke={color}
            strokeWidth={2}
            fill={`url(#grad-${yKey})`}
            dot={false}
            activeDot={{ r: 4, fill: color, stroke: 'var(--surface)', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
