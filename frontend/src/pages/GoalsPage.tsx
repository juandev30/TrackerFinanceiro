import { useEffect, useState, type FormEvent } from 'react'
import { CalendarClock, CheckCircle2, MoreHorizontal, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge, Card, EmptyState, ErrorState, ProgressBar, Skeleton } from '@/components/ui/Card'
import { Field, Input, Textarea } from '@/components/ui/Form'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useApi } from '@/hooks/useApi'
import { useToast } from '@/hooks/useContexts'
import { goalService } from '@/services'
import { getErrorMessage, getFieldErrors } from '@/services/api'
import type { Goal, GoalStatus } from '@/types'
import { formatCurrency, formatDate, formatPercent, parseMoney } from '@/utils/format'

const STATUS: Record<GoalStatus, { label: string; tone: 'income' | 'info' | 'expense' }> = {
  completed: { label: 'Concluída', tone: 'income' },
  in_progress: { label: 'Em andamento', tone: 'info' },
  overdue: { label: 'Prazo vencido', tone: 'expense' },
}

const toInput = (n: number) => (n ? n.toFixed(2).replace('.', ',') : '')

function GoalFormModal({ open, goal, onClose, onSaved }: { open: boolean; goal: Goal | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState({ name: '', description: '', target: '', current: '', deadline: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm({
      name: goal?.name ?? '',
      description: goal?.description ?? '',
      target: goal ? toInput(goal.target_amount) : '',
      current: goal ? toInput(goal.current_amount) : '',
      deadline: goal?.deadline ?? '',
    })
  }, [open, goal])

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    const target = parseMoney(form.target)
    const current = form.current.trim() ? parseMoney(form.current) : 0
    if (!form.name.trim()) next.name = 'Informe o nome da meta.'
    if (Number.isNaN(target) || target <= 0) next.target_amount = 'Informe um valor maior que zero.'
    if (Number.isNaN(current) || current < 0) next.current_amount = 'Valor inválido.'
    setErrors(next)
    if (Object.keys(next).length) return

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      target_amount: target,
      current_amount: current,
      deadline: form.deadline || null,
    }
    setSaving(true)
    try {
      if (goal) await goalService.update(goal.id, payload)
      else await goalService.create(payload)
      toast.success(goal ? 'Meta atualizada.' : 'Meta criada.')
      onSaved()
      onClose()
    } catch (err) {
      setErrors(getFieldErrors(err))
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? 'Editar meta' : 'Nova meta'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="goal-form" loading={saving}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Nome da meta" error={errors.name}>
          {(id) => <Input id={id} value={form.name} maxLength={100} onChange={set('name')} placeholder="Ex.: Reserva de emergência" invalid={!!errors.name} />}
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Valor desejado (R$)" error={errors.target_amount}>
            {(id) => <Input id={id} inputMode="decimal" value={form.target} onChange={set('target')} placeholder="0,00" invalid={!!errors.target_amount} />}
          </Field>
          <Field label="Já economizado (R$)" error={errors.current_amount}>
            {(id) => <Input id={id} inputMode="decimal" value={form.current} onChange={set('current')} placeholder="0,00" invalid={!!errors.current_amount} />}
          </Field>
        </div>
        <Field label="Data limite (opcional)" error={errors.deadline}>
          {(id) => <Input id={id} type="date" value={form.deadline} onChange={set('deadline')} />}
        </Field>
        <Field label="Descrição (opcional)">
          {(id) => <Textarea id={id} value={form.description} maxLength={500} onChange={set('description')} />}
        </Field>
      </form>
    </Modal>
  )
}

function ContributionModal({ goal, onClose, onSaved }: { goal: Goal | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit')
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setMode('deposit')
    setValue('')
    setError(undefined)
  }, [goal])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!goal) return
    const amount = parseMoney(value)
    if (Number.isNaN(amount) || amount <= 0) return setError('Informe um valor maior que zero.')
    if (mode === 'withdraw' && amount > goal.current_amount) return setError('Valor maior que o economizado.')
    setSaving(true)
    try {
      const updated = await goalService.contribute(goal.id, mode === 'deposit' ? amount : -amount)
      toast.success(updated.status === 'completed' && goal.status !== 'completed' ? 'Parabéns, meta concluída! 🎉' : 'Valor registrado.')
      onSaved()
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={!!goal}
      onClose={onClose}
      title="Atualizar valor economizado"
      description={goal ? `${goal.name} · ${formatCurrency(goal.current_amount)} de ${formatCurrency(goal.target_amount)}` : undefined}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="contribution-form" loading={saving}>
            Confirmar
          </Button>
        </>
      }
    >
      <form id="contribution-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <SegmentedControl
          ariaLabel="Operação"
          value={mode}
          onChange={setMode}
          className="w-full"
          options={[
            { value: 'deposit', label: 'Adicionar' },
            { value: 'withdraw', label: 'Retirar' },
          ]}
        />
        <Field label="Valor (R$)" error={error}>
          {(id) => <Input id={id} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0,00" invalid={!!error} />}
        </Field>
      </form>
    </Modal>
  )
}

function GoalCard({ goal, onEdit, onDelete, onContribute }: { goal: Goal; onEdit: () => void; onDelete: () => void; onContribute: () => void }) {
  const [menu, setMenu] = useState(false)
  const status = STATUS[goal.status]
  return (
    <Card className="flex flex-col p-6 transition-colors hover:border-border-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2.5">
            <Badge tone={status.tone}>
              {goal.status === 'completed' && <CheckCircle2 className="size-3" />}
              {status.label}
            </Badge>
          </div>
          <h3 className="truncate text-[15px] font-semibold">{goal.name}</h3>
          {goal.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{goal.description}</p>}
        </div>
        <div className="relative">
          <Button variant="ghost" size="icon" className="size-8" aria-label="Ações da meta" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            <MoreHorizontal className="size-4" />
          </Button>
          {menu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} aria-hidden />
              <div className="absolute right-0 z-20 mt-1.5 w-40 animate-fade-in rounded-2xl border border-border bg-surface-2 p-1.5 shadow-pop">
                <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-surface-3" onClick={() => { setMenu(false); onEdit() }}>
                  <Pencil className="size-3.5" /> Editar
                </button>
                <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-expense-text hover:bg-expense-soft" onClick={() => { setMenu(false); onDelete() }}>
                  <Trash2 className="size-3.5" /> Excluir
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-2xl font-semibold tracking-tight tabular">{formatCurrency(goal.current_amount)}</p>
          <p className="mt-0.5 text-xs text-subtle tabular">guardado de {formatCurrency(goal.target_amount)}</p>
        </div>
        <span className="text-sm font-semibold tabular">{formatPercent(goal.progress)}</span>
      </div>
      <ProgressBar value={goal.progress} tone={goal.status === 'overdue' ? 'warning' : 'income'} className="mt-3" />

      <div className="mt-5 flex flex-1 flex-col justify-end gap-1.5 text-xs text-muted">
        {goal.deadline && (
          <p className="flex items-center gap-1.5">
            <CalendarClock className="size-3.5" />
            {formatDate(goal.deadline)}
            {goal.status === 'in_progress' && goal.days_remaining != null && ` · ${goal.days_remaining} dia(s) restante(s)`}
          </p>
        )}
        {goal.status !== 'completed' && (
          <p>
            Faltam <span className="font-medium text-fg tabular">{formatCurrency(goal.remaining_amount)}</span>
            {goal.monthly_required != null && (
              <>
                {' '}· guardar <span className="font-medium text-fg tabular">{formatCurrency(goal.monthly_required)}</span>/mês
              </>
            )}
          </p>
        )}
      </div>
      <Button variant="secondary" size="sm" className="mt-5 w-full" onClick={onContribute}>
        Atualizar valor
      </Button>
    </Card>
  )
}

export default function GoalsPage() {
  const toast = useToast()
  const [filter, setFilter] = useState<'all' | GoalStatus>('all')
  const { data, loading, error, refetch } = useApi(() => goalService.list(), [])
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [contributing, setContributing] = useState<Goal | null>(null)
  const [deleting, setDeleting] = useState<Goal | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const goals = (data?.goals ?? []).filter((g) => filter === 'all' || g.status === filter)

  async function confirmDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await goalService.remove(deleting.id)
      toast.success('Meta excluída.')
      setDeleting(null)
      void refetch()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Metas financeiras"
        description="Defina objetivos e acompanhe seu progresso."
        actions={
          <Button onClick={() => { setEditing(null); setFormOpen(true) }}>
            <Plus className="size-4" /> Nova meta
          </Button>
        }
      />

      {error ? (
        <Card>
          <ErrorState message={error} onRetry={refetch} />
        </Card>
      ) : loading && !data ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-72 w-full rounded-3xl" />
          ))}
        </div>
      ) : data && data.total === 0 ? (
        <Card>
          <EmptyState
            icon={Target}
            title="Nenhuma meta cadastrada"
            description="Crie metas como reserva de emergência, viagem ou um novo equipamento e acompanhe a evolução."
            action={
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="size-4" /> Criar meta
              </Button>
            }
          />
        </Card>
      ) : (
        data && (
          <>
            <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <Card className="p-4 sm:p-5">
                <p className="text-xs font-medium text-muted">Total economizado</p>
                <p className="mt-1.5 truncate text-xl font-semibold tracking-tight tabular sm:text-2xl">{formatCurrency(data.total_saved)}</p>
              </Card>
              <Card className="p-4 sm:p-5">
                <p className="text-xs font-medium text-muted">Soma dos objetivos</p>
                <p className="mt-1.5 truncate text-xl font-semibold tracking-tight tabular sm:text-2xl">{formatCurrency(data.total_target)}</p>
              </Card>
              <Card className="p-4 sm:p-5">
                <p className="text-xs font-medium text-muted">Progresso geral</p>
                <p className="mt-1.5 text-xl font-semibold tracking-tight tabular sm:text-2xl">{formatPercent(data.overall_progress)}</p>
                <ProgressBar value={data.overall_progress} className="mt-2.5" />
              </Card>
              <Card className="p-4 sm:p-5">
                <p className="text-xs font-medium text-muted">Concluídas / pendentes</p>
                <p className="mt-1.5 text-xl font-semibold tracking-tight tabular sm:text-2xl">
                  {data.completed} <span className="text-subtle">/ {data.in_progress + data.overdue}</span>
                </p>
              </Card>
            </div>
            <SegmentedControl
              ariaLabel="Filtrar metas"
              value={filter}
              onChange={setFilter}
              className="mb-4"
              options={[
                { value: 'all', label: `Todas (${data.total})` },
                { value: 'in_progress', label: `Em andamento (${data.in_progress})` },
                { value: 'completed', label: `Concluídas (${data.completed})` },
                { value: 'overdue', label: `Vencidas (${data.overdue})` },
              ]}
            />
            {goals.length === 0 ? (
              <Card>
                <EmptyState icon={Target} title="Nenhuma meta neste filtro" />
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {goals.map((g) => (
                  <GoalCard
                    key={g.id}
                    goal={g}
                    onEdit={() => { setEditing(g); setFormOpen(true) }}
                    onDelete={() => setDeleting(g)}
                    onContribute={() => setContributing(g)}
                  />
                ))}
              </div>
            )}
          </>
        )
      )}

      <GoalFormModal open={formOpen} goal={editing} onClose={() => setFormOpen(false)} onSaved={refetch} />
      <ContributionModal goal={contributing} onClose={() => setContributing(null)} onSaved={refetch} />
      <ConfirmDialog
        open={!!deleting}
        title="Excluir meta"
        message={
          <>
            Excluir a meta <strong className="text-fg">{deleting?.name}</strong>? Esta ação não pode ser desfeita.
          </>
        }
        loading={deleteLoading}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
