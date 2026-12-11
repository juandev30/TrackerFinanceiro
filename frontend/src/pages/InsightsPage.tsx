import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, EmptyState, ErrorState, Skeleton } from '@/components/ui/Card'
import { MonthPicker } from '@/components/ui/MonthPicker'
import { InsightCard } from '@/components/insights/InsightCard'
import { useApi } from '@/hooks/useApi'
import { insightService } from '@/services'
import type { Insight } from '@/types'
import { currentMonth, formatDate } from '@/utils/format'

const GROUPS: { title: string; kinds: string[] }[] = [
  { title: 'Alertas', kinds: ['spending_increase', 'category_increase', 'savings_rate', 'spending_decrease'] },
  { title: 'Onde você mais gasta', kinds: ['top_category'] },
  { title: 'Sugestões para economizar', kinds: ['saving_tip'] },
  { title: 'Padrões identificados', kinds: ['pattern', 'recurring'] },
  { title: 'Informações', kinds: ['insufficient_data'] },
]

export default function InsightsPage() {
  const [month, setMonth] = useState(currentMonth())
  const { data, error, refetch } = useApi(() => insightService.get(month), [month])

  const grouped = GROUPS.map((g) => ({
    ...g,
    items: (data?.insights ?? []).filter((i: Insight) => g.kinds.includes(i.kind)),
  })).filter((g) => g.items.length)

  return (
    <>
      <PageHeader
        title="Inteligência financeira"
        description="Análises, alertas e sugestões gerados a partir das suas transações reais."
        actions={<MonthPicker value={month} onChange={setMonth} />}
      />

      {error ? (
        <Card>
          <ErrorState message={error} onRetry={refetch} />
        </Card>
      ) : !data ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-3xl" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <Card>
          <EmptyState icon={Sparkles} title="Nenhum insight para este mês" />
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          <p className="max-w-3xl rounded-2xl border border-border bg-surface px-4 py-3 text-xs leading-relaxed text-subtle">
            Análise baseada em {data.generated_from.transactions} transação(ões)
            {data.generated_from.first_transaction ? ` desde ${formatDate(data.generated_from.first_transaction)}` : ''}. Nenhum dado é
            estimado ou inventado: sem histórico suficiente, a regra correspondente não gera resultado.
          </p>
          {grouped.map((group) => (
            <section key={group.title}>
              <h2 className="mb-3 text-sm font-semibold text-fg">{group.title}</h2>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {group.items.map((insight, i) => (
                  <InsightCard key={`${insight.kind}-${i}`} insight={insight} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
