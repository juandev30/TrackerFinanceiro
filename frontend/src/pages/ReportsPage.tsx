import { useState } from 'react'
import { FileSpreadsheet, FileText, Inbox } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, EmptyState, ErrorState, Skeleton } from '@/components/ui/Card'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { MonthPicker } from '@/components/ui/MonthPicker'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { BalanceChart } from '@/components/charts/BalanceChart'
import { IncomeExpenseChart } from '@/components/charts/IncomeExpenseChart'
import { useApi } from '@/hooks/useApi'
import { useToast } from '@/hooks/useContexts'
import { reportService } from '@/services'
import { getErrorMessage } from '@/services/api'
import type { Comparison } from '@/types'
import { currentMonth, formatCurrency, formatDate, formatDateShort, formatMonthLong, formatPercent, formatSignedPercent } from '@/utils/format'
import { cn } from '@/utils/cn'

function Delta({ value, higherIsBetter = true }: { value: number | null; higherIsBetter?: boolean }) {
  if (value == null) return <span className="text-subtle">—</span>
  if (value === 0) return <span className="text-muted tabular">0%</span>
  const good = value > 0 === higherIsBetter
  return <span className={cn('font-medium tabular', good ? 'text-income-text' : 'text-expense-text')}>{formatSignedPercent(value)}</span>
}

function Kpi({ label, value, comparison, higherIsBetter, tone }: { label: string; value: string; comparison?: Comparison; higherIsBetter?: boolean; tone?: string }) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={cn('mt-1.5 truncate text-xl font-semibold tracking-tight tabular sm:text-2xl', tone)}>{value}</p>
      {comparison && (
        <p className="mt-1.5 truncate text-xs text-subtle">
          <Delta value={comparison.change_pct} higherIsBetter={higherIsBetter} /> vs. {formatCurrency(comparison.previous)}
        </p>
      )}
    </Card>
  )
}

export default function ReportsPage() {
  const toast = useToast()
  const [month, setMonth] = useState(currentMonth())
  const [range, setRange] = useState<'6' | '12' | '24'>('12')
  const [exporting, setExporting] = useState<'pdf' | 'csv' | null>(null)
  const report = useApi(() => reportService.monthly(month), [month])
  const evolution = useApi(() => reportService.evolution(month, Number(range)), [month, range])
  const r = report.data
  const ev = evolution.data

  async function handleExport(format: 'pdf' | 'csv') {
    setExporting(format)
    try {
      await reportService.export(month, format)
      toast.success(`Relatório ${format.toUpperCase()} gerado.`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível exportar o relatório.'))
    } finally {
      setExporting(null)
    }
  }

  const empty = r && r.transaction_count === 0

  return (
    <>
      <PageHeader
        title="Relatórios"
        description="Análise mensal e evolução das suas finanças."
        actions={
          <>
            <MonthPicker value={month} onChange={setMonth} />
            <Button variant="secondary" onClick={() => handleExport('csv')} loading={exporting === 'csv'} disabled={!!exporting}>
              <FileSpreadsheet className="size-4" /> CSV
            </Button>
            <Button variant="secondary" onClick={() => handleExport('pdf')} loading={exporting === 'pdf'} disabled={!!exporting}>
              <FileText className="size-4" /> PDF
            </Button>
          </>
        }
      />

      {report.error ? (
        <Card>
          <ErrorState message={report.error} onRetry={report.refetch} />
        </Card>
      ) : !r ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-3xl" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Total de receitas" value={formatCurrency(r.total_income)} comparison={r.comparison.income} tone="text-income-text" />
            <Kpi label="Total de despesas" value={formatCurrency(r.total_expense)} comparison={r.comparison.expense} higherIsBetter={false} />
            <Kpi label="Saldo do mês" value={formatCurrency(r.balance)} comparison={r.comparison.balance} tone={r.balance < 0 ? 'text-expense-text' : undefined} />
            <Kpi label="Taxa de poupança" value={r.savings_rate != null ? formatPercent(r.savings_rate) : '—'} />
            <Kpi label="Categoria com maior gasto" value={r.top_expense_category?.name ?? '—'} />
            <Kpi label="Maior despesa" value={r.largest_expense ? formatCurrency(r.largest_expense.amount) : '—'} />
            <Kpi label="Despesa média por dia" value={formatCurrency(r.average_daily_expense)} />
            <Kpi label="Transações no mês" value={String(r.transaction_count)} />
          </div>

          {empty ? (
            <Card>
              <EmptyState icon={Inbox} title={`Sem transações em ${formatMonthLong(month).toLowerCase()}`} description="Escolha outro mês ou cadastre movimentações." />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              <Card className="min-w-0 lg:col-span-3">
                <CardHeader title="Saldo acumulado no mês" description="Saldo total ao fim de cada dia" />
                <div className="p-5 pt-4">
                  <BalanceChart
                    data={r.daily_evolution}
                    xKey="date"
                    yKey="cumulative_balance"
                    name="Saldo acumulado"
                    xFormatter={formatDateShort}
                    labelFormatter={formatDate}
                  />
                </div>
              </Card>
              <Card className="min-w-0 lg:col-span-2">
                <CardHeader title="Despesas por categoria" description="Comparadas ao mês anterior" />
                <div className="px-5 pt-3 pb-4">
                  <table className="w-full table-fixed text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs font-medium text-subtle">
                        <th className="py-2.5 font-medium">Categoria</th>
                        <th className="w-28 py-2.5 text-right font-medium">Valor</th>
                        <th className="w-16 py-2.5 text-right font-medium">Var.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {r.category_comparison.map((c) => {
                        const share = r.expenses_by_category.find((e) => e.category_id === c.category_id)
                        return (
                          <tr key={c.category_id}>
                            <td className="py-2.5 pr-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
                                <span className="truncate">{c.name}</span>
                                {share && <span className="hidden shrink-0 text-xs text-subtle tabular xl:inline">{formatPercent(share.percentage)}</span>}
                              </div>
                            </td>
                            <td className="py-2.5 text-right font-medium tabular">{formatCurrency(c.current)}</td>
                            <td className="py-2.5 text-right text-xs">
                              <Delta value={c.change_pct} higherIsBetter={false} />
                            </td>
                          </tr>
                        )
                      })}
                      {r.category_comparison.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-6 text-center text-muted">
                            Nenhuma despesa no período.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {r.income_by_category.length > 0 && (
            <Card>
              <CardHeader title="Receitas por categoria" />
              <div className="grid grid-cols-1 gap-3 p-5 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                {r.income_by_category.map((c) => (
                  <div key={c.category_id} className="flex items-center gap-3 rounded-2xl bg-surface-2 px-3.5 py-3">
                    <CategoryIcon icon={c.icon} color={c.color} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                    <span className="text-sm font-semibold text-income-text tabular">+{formatCurrency(c.total)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Evolução */}
          <Card>
            <CardHeader
              title="Evolução financeira"
              description={`Até ${formatMonthLong(month).toLowerCase()}`}
              action={
                <SegmentedControl
                  ariaLabel="Período da evolução"
                  value={range}
                  onChange={setRange}
                  options={[
                    { value: '6', label: '6m' },
                    { value: '12', label: '12m' },
                    { value: '24', label: '24m' },
                  ]}
                />
              }
            />
            {evolution.error ? (
              <ErrorState message={evolution.error} onRetry={evolution.refetch} />
            ) : !ev ? (
              <div className="p-5">
                <Skeleton className="h-72 w-full rounded-2xl" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 p-5 pt-4 lg:grid-cols-2">
                <div>
                  <p className="mb-3 text-xs font-medium text-muted">Receitas x despesas por mês</p>
                  <IncomeExpenseChart data={ev.months} height={240} />
                </div>
                <div>
                  <p className="mb-3 text-xs font-medium text-muted">Saldo acumulado</p>
                  <div className="mt-7">
                    <BalanceChart data={ev.months} xKey="label" yKey="cumulative_balance" name="Saldo acumulado" height={240} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 lg:col-span-2 lg:grid-cols-4">
                  <div className="rounded-2xl bg-surface-2 p-4">
                    <p className="text-xs font-medium text-muted">Receita média mensal</p>
                    <p className="mt-1 truncate text-base font-semibold tracking-tight tabular">{formatCurrency(ev.average_income)}</p>
                  </div>
                  <div className="rounded-2xl bg-surface-2 p-4">
                    <p className="text-xs font-medium text-muted">Despesa média mensal</p>
                    <p className="mt-1 truncate text-base font-semibold tracking-tight tabular">{formatCurrency(ev.average_expense)}</p>
                  </div>
                  <div className="rounded-2xl bg-surface-2 p-4">
                    <p className="text-xs font-medium text-muted">Melhor mês</p>
                    <p className="mt-1 truncate text-base font-semibold tracking-tight tabular">
                      {ev.best_month ? `${ev.best_month.label} · ${formatCurrency(ev.best_month.balance)}` : '—'}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-surface-2 p-4">
                    <p className="text-xs font-medium text-muted">Pior mês</p>
                    <p className="mt-1 truncate text-base font-semibold tracking-tight tabular">
                      {ev.worst_month ? `${ev.worst_month.label} · ${formatCurrency(ev.worst_month.balance)}` : '—'}
                    </p>
                  </div>
                </div>
                {/* Tabela com os mesmos dados dos gráficos (acessibilidade) */}
                <details className="lg:col-span-2">
                  <summary className="inline-flex cursor-pointer items-center rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-muted transition-colors hover:text-fg">Ver dados em tabela</summary>
                  <div className="mt-3 overflow-x-auto rounded-2xl border border-border">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-surface-2 text-left text-xs font-medium text-subtle">
                          <th className="px-4 py-2.5 font-medium">Mês</th>
                          <th className="px-4 py-2.5 text-right font-medium">Receitas</th>
                          <th className="px-4 py-2.5 text-right font-medium">Despesas</th>
                          <th className="px-4 py-2.5 text-right font-medium">Saldo</th>
                          <th className="px-4 py-2.5 text-right font-medium">Acumulado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular">
                        {ev.months.map((m) => (
                          <tr key={m.month} className="transition-colors hover:bg-surface-2">
                            <td className="px-4 py-2.5">{m.label}</td>
                            <td className="px-4 py-2.5 text-right text-income-text">{formatCurrency(m.income)}</td>
                            <td className="px-4 py-2.5 text-right">{formatCurrency(m.expense)}</td>
                            <td className={cn('px-4 py-2.5 text-right', m.balance < 0 && 'text-expense-text')}>{formatCurrency(m.balance)}</td>
                            <td className="px-4 py-2.5 text-right">{formatCurrency(m.cumulative_balance)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  )
}
