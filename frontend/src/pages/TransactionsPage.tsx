import { useMemo, useState } from 'react'
import { ArrowDownUp, ChevronLeft, ChevronRight, Inbox, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, ErrorState, Skeleton } from '@/components/ui/Card'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { Input, Select } from '@/components/ui/Form'
import { ConfirmDialog } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { TransactionAmount } from '@/components/transactions/TransactionAmount'
import { TransactionFormModal } from '@/components/transactions/TransactionFormModal'
import { useApi } from '@/hooks/useApi'
import { useCategories } from '@/hooks/useCategories'
import { useToast } from '@/hooks/useContexts'
import { useDebounce } from '@/hooks/useDebounce'
import { transactionService } from '@/services'
import { getErrorMessage } from '@/services/api'
import type { Transaction, TransactionFilters, TransactionType } from '@/types'
import { currentMonth, formatCurrency, formatDate, monthRange, shiftMonth, todayISO } from '@/utils/format'
import { cn } from '@/utils/cn'

type Period = 'month' | 'last_month' | '3m' | 'year' | 'all' | 'custom'
const PAGE_SIZE = 15

function periodRange(period: Period): { start?: string; end?: string } {
  const month = currentMonth()
  switch (period) {
    case 'month':
      return { start: monthRange(month).start, end: monthRange(month).end }
    case 'last_month': {
      const r = monthRange(shiftMonth(month, -1))
      return { start: r.start, end: r.end }
    }
    case '3m':
      return { start: monthRange(shiftMonth(month, -2)).start, end: todayISO() }
    case 'year':
      return { start: `${month.slice(0, 4)}-01-01`, end: `${month.slice(0, 4)}-12-31` }
    default:
      return {}
  }
}

export default function TransactionsPage() {
  const toast = useToast()
  const { categories } = useCategories()
  const [search, setSearch] = useState('')
  const [type, setType] = useState<'all' | TransactionType>('all')
  const [categoryId, setCategoryId] = useState('')
  const [period, setPeriod] = useState<Period>('month')
  const [custom, setCustom] = useState({ start: '', end: '' })
  const [sort, setSort] = useState<'date:desc' | 'date:asc' | 'amount:desc' | 'amount:asc'>('date:desc')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Transaction | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const debouncedSearch = useDebounce(search)

  const filters: TransactionFilters = useMemo(() => {
    const customValid = !(custom.start && custom.end && custom.start > custom.end)
    const range =
      period === 'custom'
        ? customValid
          ? { start: custom.start || undefined, end: custom.end || undefined }
          : { start: custom.start || undefined }
        : periodRange(period)
    const [sort_by, order] = sort.split(':') as [TransactionFilters['sort_by'], TransactionFilters['order']]
    return {
      search: debouncedSearch.trim() || undefined,
      type: type === 'all' ? undefined : type,
      category_id: categoryId || undefined,
      start_date: range.start,
      end_date: range.end,
      sort_by,
      order,
    }
  }, [debouncedSearch, type, categoryId, period, custom, sort])

  const filterKey = JSON.stringify(filters)
  const list = useApi(() => transactionService.list(filters, page, PAGE_SIZE), [filterKey, page])
  const summary = useApi(() => transactionService.summary(filters), [filterKey])

  // Volta para a página 1 quando os filtros mudam
  const [lastKey, setLastKey] = useState(filterKey)
  if (lastKey !== filterKey) {
    setLastKey(filterKey)
    setPage(1)
  }

  const visibleCategories = categories.filter((c) => type === 'all' || c.type === type)
  const hasFilters = !!(search || type !== 'all' || categoryId || period !== 'month')
  const invalidRange = period === 'custom' && custom.start && custom.end && custom.start > custom.end

  const refresh = () => {
    void list.refetch()
    void summary.refetch()
  }

  function clearFilters() {
    setSearch('')
    setType('all')
    setCategoryId('')
    setPeriod('month')
    setCustom({ start: '', end: '' })
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await transactionService.remove(deleting.id)
      toast.success('Transação excluída.')
      setDeleting(null)
      if (list.data && list.data.items.length === 1 && page > 1) setPage(page - 1)
      else refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleteLoading(false)
    }
  }

  const data = list.data

  return (
    <>
      <PageHeader
        title="Transações"
        description="Cadastre, filtre e acompanhe suas receitas e despesas."
        actions={
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <Plus className="size-4" /> Nova transação
          </Button>
        }
      />

      {/* Filtros */}
      <Card className="mb-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por descrição ou observação…"
                className="pl-9"
                aria-label="Buscar transações"
                maxLength={100}
              />
            </div>
            <SegmentedControl
              ariaLabel="Filtrar por tipo"
              value={type}
              onChange={(v) => {
                setType(v)
                setCategoryId('')
              }}
              options={[
                { value: 'all', label: 'Todas' },
                { value: 'income', label: 'Receitas' },
                { value: 'expense', label: 'Despesas' },
              ]}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Período">
              <option value="month">Este mês</option>
              <option value="last_month">Mês passado</option>
              <option value="3m">Últimos 3 meses</option>
              <option value="year">Este ano</option>
              <option value="all">Todo o período</option>
              <option value="custom">Personalizado…</option>
            </Select>
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Categoria">
              <option value="">Todas as categorias</option>
              {visibleCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {type === 'all' ? `(${c.type === 'income' ? 'receita' : 'despesa'})` : ''}
                </option>
              ))}
            </Select>
            <div className="relative">
              <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Ordenação">
                <option value="date:desc">Mais recentes</option>
                <option value="date:asc">Mais antigas</option>
                <option value="amount:desc">Maior valor</option>
                <option value="amount:asc">Menor valor</option>
              </Select>
              <ArrowDownUp className="pointer-events-none absolute top-1/2 right-8 hidden size-3.5 -translate-y-1/2 text-subtle sm:block" />
            </div>
            {hasFilters && (
              <Button variant="ghost" onClick={clearFilters} className="justify-self-start">
                <X className="size-4" /> Limpar filtros
              </Button>
            )}
          </div>
          {period === 'custom' && (
            <div className="grid grid-cols-2 gap-3 sm:max-w-md">
              <Input type="date" value={custom.start} onChange={(e) => setCustom((c) => ({ ...c, start: e.target.value }))} aria-label="Data inicial" />
              <Input type="date" value={custom.end} onChange={(e) => setCustom((c) => ({ ...c, end: e.target.value }))} aria-label="Data final" />
              {invalidRange && <p className="col-span-2 text-xs text-expense-text">A data inicial deve ser anterior à final.</p>}
            </div>
          )}
        </div>
      </Card>

      {/* Resumo do filtro */}
      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-4">
        {[
          { label: 'Receitas', value: summary.data?.total_income, className: 'text-income-text' },
          { label: 'Despesas', value: summary.data?.total_expense, className: 'text-fg' },
          { label: 'Saldo', value: summary.data?.balance, className: (summary.data?.balance ?? 0) < 0 ? 'text-expense-text' : 'text-fg' },
        ].map((item) => (
          <Card key={item.label} className="px-3 py-3.5 sm:px-5 sm:py-4">
            <p className="text-[11px] font-medium text-muted sm:text-xs">{item.label}</p>
            {item.value === undefined ? (
              <Skeleton className="mt-2 h-6 w-24 rounded-full" />
            ) : (
              <p className={cn('mt-1 truncate text-sm font-semibold tracking-tight tabular sm:text-xl', item.className)}>{formatCurrency(item.value)}</p>
            )}
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        {list.error ? (
          <ErrorState message={list.error} onRetry={list.refetch} />
        ) : !data ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full rounded-xl" />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={hasFilters ? 'Nenhuma transação encontrada' : 'Nenhuma transação neste mês'}
            description={hasFilters ? 'Ajuste os filtros ou a busca.' : 'Cadastre uma receita ou despesa para começar.'}
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              ) : (
                <Button onClick={() => setFormOpen(true)}>
                  <Plus className="size-4" /> Nova transação
                </Button>
              )
            }
          />
        ) : (
          <div className={cn('transition-opacity', list.loading && 'opacity-60')}>
            {/* Tabela (desktop) */}
            <table className="hidden w-full text-sm md:table">
              <thead>
                <tr className="border-b border-border text-left text-xs font-medium text-subtle">
                  <th className="px-5 pt-4 pb-3 font-medium">Descrição</th>
                  <th className="px-5 pt-4 pb-3 font-medium">Categoria</th>
                  <th className="px-5 pt-4 pb-3 font-medium">Data</th>
                  <th className="px-5 pt-4 pb-3 text-right font-medium">Valor</th>
                  <th className="w-24 px-5 pt-4 pb-3" aria-label="Ações" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((t) => (
                  <tr key={t.id} className="group transition-colors hover:bg-surface-2">
                    <td className="max-w-xs px-5 py-3.5">
                      <p className="truncate font-medium">{t.description}</p>
                      {t.notes && <p className="mt-0.5 truncate text-xs text-subtle">{t.notes}</p>}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="flex items-center gap-2.5 text-muted">
                        <CategoryIcon icon={t.category.icon} color={t.category.color} size="sm" />
                        {t.category.name}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-subtle tabular">{formatDate(t.date)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <TransactionAmount type={t.type} amount={t.amount} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1 opacity-60 transition group-hover:opacity-100">
                        <Button variant="ghost" size="icon" className="size-8" aria-label={`Editar ${t.description}`} onClick={() => { setEditing(t); setFormOpen(true) }}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="size-8 hover:text-expense-text" aria-label={`Excluir ${t.description}`} onClick={() => setDeleting(t)}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Lista (mobile) */}
            <ul className="divide-y divide-border md:hidden">
              {data.items.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2">
                  <CategoryIcon icon={t.category.icon} color={t.category.color} />
                  <button className="min-w-0 flex-1 text-left" onClick={() => { setEditing(t); setFormOpen(true) }}>
                    <p className="truncate text-sm font-medium">{t.description}</p>
                    <p className="truncate text-xs text-subtle">
                      {t.category.name} · {formatDate(t.date)}
                    </p>
                  </button>
                  <div className="flex flex-col items-end gap-1">
                    <TransactionAmount type={t.type} amount={t.amount} className="text-sm" />
                    <button className="text-xs text-subtle hover:text-expense-text" onClick={() => setDeleting(t)}>
                      Excluir
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {/* Paginação */}
            <div className="flex items-center justify-between border-t border-border px-5 py-3.5 text-xs text-subtle">
              <span>
                {data.total} transação(ões) · página {data.page} de {data.pages}
              </span>
              <div className="flex gap-1">
                <Button variant="secondary" size="icon" className="size-8" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Página anterior">
                  <ChevronLeft className="size-4" />
                </Button>
                <Button variant="secondary" size="icon" className="size-8" disabled={page >= data.pages} onClick={() => setPage(page + 1)} aria-label="Próxima página">
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      <TransactionFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
        categories={categories}
        transaction={editing}
        defaultType={type === 'income' ? 'income' : 'expense'}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Excluir transação"
        message={
          <>
            Tem certeza que deseja excluir <strong className="text-fg">{deleting?.description}</strong>? Esta ação não pode ser desfeita.
          </>
        }
        loading={deleteLoading}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
