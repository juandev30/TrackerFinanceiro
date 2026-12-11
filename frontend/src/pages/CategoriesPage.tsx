import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, ErrorState, Skeleton } from '@/components/ui/Card'
import { CATEGORY_COLORS, CATEGORY_ICONS, CategoryIcon } from '@/components/ui/CategoryIcon'
import { Field, Input, Select } from '@/components/ui/Form'
import { Modal } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useCategories } from '@/hooks/useCategories'
import { useToast } from '@/hooks/useContexts'
import { categoryService } from '@/services'
import { getErrorMessage, getFieldErrors } from '@/services/api'
import type { Category, TransactionType } from '@/types'
import { cn } from '@/utils/cn'

function CategoryFormModal({
  open,
  onClose,
  onSaved,
  category,
  defaultType,
}: {
  open: boolean
  onClose: () => void
  onSaved: () => void
  category: Category | null
  defaultType: TransactionType
}) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [type, setType] = useState<TransactionType>(defaultType)
  const [color, setColor] = useState(CATEGORY_COLORS[0])
  const [icon, setIcon] = useState('tag')
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError(undefined)
    setName(category?.name ?? '')
    setType(category?.type ?? defaultType)
    setColor(category?.color ?? CATEGORY_COLORS[0])
    setIcon(category?.icon ?? 'tag')
  }, [open, category, defaultType])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Informe o nome.')
    if (name.trim().length > 60) return setError('Máximo de 60 caracteres.')
    setSaving(true)
    try {
      if (category) await categoryService.update(category.id, { name: name.trim(), color, icon })
      else await categoryService.create({ name: name.trim(), type, color, icon })
      toast.success(category ? 'Categoria atualizada.' : 'Categoria criada.')
      onSaved()
      onClose()
    } catch (err) {
      setError(getFieldErrors(err).name ?? getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={category ? 'Editar categoria' : 'Nova categoria'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="category-form" loading={saving}>
            Salvar
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {!category && (
          <SegmentedControl
            ariaLabel="Tipo da categoria"
            value={type}
            onChange={setType}
            className="w-full"
            options={[
              { value: 'expense', label: 'Despesa' },
              { value: 'income', label: 'Receita' },
            ]}
          />
        )}
        <Field label="Nome" error={error}>
          {(id) => <Input id={id} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} invalid={!!error} />}
        </Field>
        <div>
          <p className="mb-2 text-xs font-medium text-muted">Cor</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={cn(
                  'size-8 rounded-full ring-offset-2 ring-offset-surface transition hover:scale-105',
                  color === c && 'ring-2 ring-accent',
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-muted">Ícone</p>
          <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10" role="radiogroup" aria-label="Ícone">
            {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={icon === key}
                aria-label={key}
                onClick={() => setIcon(key)}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-full border transition',
                  icon === key
                    ? 'border-transparent bg-accent-soft text-accent-text ring-2 ring-accent'
                    : 'border-border bg-surface-2 text-muted hover:border-border-strong hover:text-fg',
                )}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface-2 px-3.5 py-2.5 text-sm font-medium">
          <CategoryIcon icon={icon} color={color} size="sm" />
          <span>{name || 'Pré-visualização'}</span>
        </div>
      </form>
    </Modal>
  )
}

function DeleteCategoryModal({
  category,
  categories,
  onClose,
  onDeleted,
}: {
  category: Category | null
  categories: Category[]
  onClose: () => void
  onDeleted: () => void
}) {
  const toast = useToast()
  const [target, setTarget] = useState('')
  const [loading, setLoading] = useState(false)
  const candidates = categories.filter((c) => category && c.type === category.type && c.id !== category.id)
  const needsTarget = (category?.transaction_count ?? 0) > 0

  useEffect(() => setTarget(''), [category])

  async function handleDelete() {
    if (!category) return
    if (needsTarget && !target) return toast.error('Escolha a categoria que receberá as transações.')
    setLoading(true)
    try {
      await categoryService.remove(category.id, needsTarget ? target : undefined)
      toast.success('Categoria excluída.')
      onDeleted()
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={!!category}
      onClose={onClose}
      title="Excluir categoria"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleDelete} loading={loading} disabled={needsTarget && candidates.length === 0}>
            Excluir
          </Button>
        </>
      }
    >
      {category && (
        <div className="flex flex-col gap-4 text-sm text-muted">
          {needsTarget ? (
            <>
              <p>
                <strong className="text-fg">{category.name}</strong> possui {category.transaction_count} transação(ões) vinculada(s). Para não
                perder nenhum registro, escolha para qual categoria elas serão movidas.
              </p>
              {candidates.length === 0 ? (
                <p className="text-expense-text">Crie outra categoria deste tipo antes de excluir esta.</p>
              ) : (
                <Field label="Mover transações para">
                  {(id) => (
                    <Select id={id} value={target} onChange={(e) => setTarget(e.target.value)}>
                      <option value="">Selecione…</option>
                      {candidates.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              )}
            </>
          ) : (
            <p>
              Excluir a categoria <strong className="text-fg">{category.name}</strong>? Ela não possui transações vinculadas.
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}

export default function CategoriesPage() {
  const { categories, loading, error, refetch, data } = useCategories()
  const [tab, setTab] = useState<TransactionType>('expense')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const visible = categories.filter((c) => c.type === tab)

  return (
    <>
      <PageHeader
        title="Categorias"
        description="Organize suas transações com categorias personalizadas."
        actions={
          <Button onClick={() => { setEditing(null); setFormOpen(true) }}>
            <Plus className="size-4" /> Nova categoria
          </Button>
        }
      />
      <SegmentedControl
        ariaLabel="Tipo"
        value={tab}
        onChange={setTab}
        className="mb-4"
        options={[
          { value: 'expense', label: `Despesas (${categories.filter((c) => c.type === 'expense').length})` },
          { value: 'income', label: `Receitas (${categories.filter((c) => c.type === 'income').length})` },
        ]}
      />
      {error ? (
        <Card>
          <ErrorState message={error} onRetry={refetch} />
        </Card>
      ) : loading && !data ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[82px] w-full rounded-3xl" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState icon={Tags} title="Nenhuma categoria" description="Crie categorias para organizar suas transações." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((c) => (
            <Card key={c.id} className="group flex items-center gap-3.5 p-5 transition-colors hover:border-border-strong">
              <CategoryIcon icon={c.icon} color={c.color} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{c.name}</p>
                <p className="text-xs text-subtle">
                  {c.transaction_count === 0 ? 'Nenhuma transação' : `${c.transaction_count} transação(ões)`}
                </p>
              </div>
              <div className="flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                <Button variant="ghost" size="icon" className="size-8" aria-label={`Editar ${c.name}`} onClick={() => { setEditing(c); setFormOpen(true) }}>
                  <Pencil className="size-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="size-8 hover:text-expense-text" aria-label={`Excluir ${c.name}`} onClick={() => setDeleting(c)}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <CategoryFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={refetch} category={editing} defaultType={tab} />
      <DeleteCategoryModal category={deleting} categories={categories} onClose={() => setDeleting(null)} onDeleted={refetch} />
    </>
  )
}
