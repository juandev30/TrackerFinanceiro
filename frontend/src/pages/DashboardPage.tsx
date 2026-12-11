import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Inbox, PiggyBank, Plus, Tag, TrendingDown, TrendingUp, Wallet, ChartPie, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, EmptyState, ErrorState, Skeleton } from '@/components/ui/Card'
import { CATEGORY_ICONS } from '@/components/ui/CategoryIcon'
import { MonthPicker } from '@/components/ui/MonthPicker'
import { StatCard, StatCardSkeleton } from '@/components/dashboard/StatCard'
import { IncomeExpenseChart } from '@/components/charts/IncomeExpenseChart'
import { CategoryDonut } from '@/components/charts/CategoryDonut'
import { InsightCard } from '@/components/insights/InsightCard'
import { TransactionAmount } from '@/components/transactions/TransactionAmount'
import { TransactionFormModal } from '@/components/transactions/TransactionFormModal'
import { useApi } from '@/hooks/useApi'
import { useAuth } from '@/hooks/useContexts'
import { useCategories } from '@/hooks/useCategories'
import { dashboardService, insightService } from '@/services'
import { currentMonth, formatDateShort, formatPercent } from '@/utils/format'

export default function DashboardPage() {
  const { user } = useAuth()
  const [month, setMonth] = useState(currentMonth())
  const [formOpen, setFormOpen] = useState(false)
  const { categories, refetch: refetchCategories } = useCategories()
  const dashboard = useApi(() => dashboardService.get(month), [month])
  const insights = useApi(() => insightService.get(month), [month])
  const d = dashboard.data

  const refresh = () => {
    void dashboard.refetch()
    void insights.refetch()
    void refetchCategories()
  }

  const firstName = user?.name.split(' ')[0] ?? ''
  const hasAnyData = d && (d.recent_transactions.length > 0 || d.total_balance !== 0)

  return (
    <>
      <PageHeader
        title={`Olá, ${firstName}`}
        description="Visão geral das suas finanças."
        actions={
          <>
            <MonthPicker value={month} onChange={setMonth} />
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="size-4" /> Nova transação
            </Button>
          </>
        }
      />

      {dashboard.error ? (
        <Card>
          <ErrorState message={dashboard.error} onRetry={dashboard.refetch} />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {!d ? (
              Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
            ) : (
              <>
                <StatCard label="Saldo total" value={d.total_balance} icon={Wallet} valueTone="auto" hint="Todas as movimentações" hero />
                <StatCard label="Receitas do mês" value={d.income.current} icon={TrendingUp} changePct={d.income.change_pct} valueTone="income" />
                <StatCard label="Despesas do mês" value={d.expense.current} icon={TrendingDown} changePct={d.expense.change_pct} higherIsBetter={false} />
                <StatCard
                  label="Economia do mês"
                  value={d.savings.current}
                  icon={PiggyBank}
                  changePct={d.savings.previous !== 0 ? d.savings.change_pct : null}
                  valueTone="auto"
                />
              </>
            )}
          </div>

          {d && !hasAnyData ? (
            <Card>
              <EmptyState
                icon={Inbox}
                title="Nenhuma movimentação ainda"
                description="Cadastre sua primeira receita ou despesa para ver gráficos, relatórios e insights com base nos seus dados."
                action={
                  <Button onClick={() => setFormOpen(true)}>
                    <Plus className="size-4" /> Cadastrar transação
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
                <Card className="min-w-0 lg:col-span-3">
                  <CardHeader
                    title="Receitas x despesas"
                    description="Últimos 6 meses"
                    action={
                      d?.savings_rate != null && (
                        <span className="text-xs text-muted">
                          Taxa de poupança no mês: <span className="font-semibold text-fg tabular">{formatPercent(d.savings_rate)}</span>
                        </span>
                      )
                    }
                  />
                  <div className="p-5 pt-5">{d ? <IncomeExpenseChart data={d.monthly_series} /> : <Skeleton className="h-[280px] w-full rounded-2xl" />}</div>
                </Card>
                <Card className="min-w-0 lg:col-span-2">
                  <CardHeader title="Despesas por categoria" description="Mês selecionado" />
                  <div className="p-5 pt-4">
                    {!d ? (
                      <Skeleton className="h-44 w-full rounded-2xl" />
                    ) : d.expenses_by_category.length === 0 ? (
                      <EmptyState icon={ChartPie} title="Sem despesas neste mês" />
                    ) : (
                      <CategoryDonut data={d.expenses_by_category} />
                    )}
                  </div>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
                <Card className="min-w-0 lg:col-span-3">
                  <CardHeader
                    title="Últimas transações"
                    action={
                      <Link to="/transacoes" className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-2 px-3 text-xs font-medium text-muted transition hover:bg-surface-3 hover:text-fg">
                        Ver todas <ArrowRight className="size-3" />
                      </Link>
                    }
                  />
                  <div className="px-2 pt-3 pb-3">
                    {!d ? (
                      <div className="space-y-3 p-3">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Skeleton key={i} className="h-10 w-full rounded-2xl" />
                        ))}
                      </div>
                    ) : (
                      <ul className="flex flex-col gap-0.5">
                        {d.recent_transactions.map((t) => (
                          <li key={t.id} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-surface-2">
                            <RoundCategoryIcon icon={t.category.icon} color={t.category.color} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold">{t.description}</p>
                              <p className="mt-0.5 truncate text-xs text-subtle">
                                {t.category.name} · {formatDateShort(t.date)}
                              </p>
                            </div>
                            <TransactionAmount type={t.type} amount={t.amount} className="text-right text-sm" />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </Card>
                <Card className="min-w-0 lg:col-span-2">
                  <CardHeader
                    title="Insights"
                    description="Baseados nos seus dados"
                    action={
                      <Link to="/insights" className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-2 px-3 text-xs font-medium text-muted transition hover:bg-surface-3 hover:text-fg">
                        Ver todos <ArrowRight className="size-3" />
                      </Link>
                    }
                  />
                  <div className="divide-y divide-border px-5 pb-2">
                    {insights.loading && !insights.data ? (
                      <div className="space-y-3 py-3">
                        <Skeleton className="h-12 w-full rounded-2xl" />
                        <Skeleton className="h-12 w-full rounded-2xl" />
                      </div>
                    ) : insights.data?.insights.length ? (
                      [...insights.data.insights]
                        .sort((a, b) => rank(b.severity) - rank(a.severity))
                        .slice(0, 3)
                        .map((i, idx) => <InsightCard key={idx} insight={i} compact />)
                    ) : (
                      <EmptyState icon={Sparkles} title="Nenhum insight" />
                    )}
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      <TransactionFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={refresh} categories={categories} />
    </>
  )
}

/** Ícone de categoria em chip redondo (padrão das listas do dashboard). */
function RoundCategoryIcon({ icon, color }: { icon: string; color: string }) {
  const Icon = CATEGORY_ICONS[icon] ?? Tag
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${color}1f`, color }} aria-hidden>
      <Icon className="size-4" />
    </span>
  )
}

const rank = (s: string) => ({ danger: 3, warning: 2, positive: 1, info: 0 })[s] ?? 0
