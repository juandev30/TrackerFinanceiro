import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Form'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/hooks/useContexts'
import { transactionService } from '@/services'
import { getErrorMessage, getFieldErrors } from '@/services/api'
import type { Category, Transaction, TransactionType } from '@/types'
import { cn } from '@/utils/cn'
import { parseMoney, todayISO } from '@/utils/format'

const TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: 'expense', label: 'Despesa' },
  { value: 'income', label: 'Receita' },
]

interface Props {
  open: boolean
  onClose: () => void
  onSaved: (transaction: Transaction) => void
  categories: Category[]
  transaction?: Transaction | null
  defaultType?: TransactionType
}

type Errors = Partial<Record<'description' | 'amount' | 'date' | 'category_id' | 'notes', string>>

const formatAmountInput = (n: number) => n.toFixed(2).replace('.', ',')

export function TransactionFormModal({ open, onClose, onSaved, categories, transaction, defaultType = 'expense' }: Props) {
  const toast = useToast()
  const editing = !!transaction
  const [type, setType] = useState<TransactionType>(defaultType)
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayISO())
  const [categoryId, setCategoryId] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  // Preenche o formulário ao abrir
  useEffect(() => {
    if (!open) return
    setErrors({})
    if (transaction) {
      setType(transaction.type)
      setDescription(transaction.description)
      setAmount(formatAmountInput(transaction.amount))
      setDate(transaction.date)
      setCategoryId(transaction.category.id)
      setNotes(transaction.notes ?? '')
    } else {
      setType(defaultType)
      setDescription('')
      setAmount('')
      setDate(todayISO())
      setCategoryId('')
      setNotes('')
    }
  }, [open, transaction, defaultType])

  const options = useMemo(() => categories.filter((c) => c.type === type), [categories, type])

  // Ao trocar o tipo, limpa categoria incompatível
  useEffect(() => {
    if (categoryId && !options.some((c) => c.id === categoryId)) setCategoryId('')
  }, [options, categoryId])

  function validate(): Errors {
    const next: Errors = {}
    if (!description.trim()) next.description = 'Informe uma descrição.'
    else if (description.trim().length > 160) next.description = 'Máximo de 160 caracteres.'
    const value = parseMoney(amount)
    if (Number.isNaN(value)) next.amount = 'Valor inválido (ex.: 1.234,56).'
    else if (value <= 0) next.amount = 'O valor deve ser maior que zero.'
    else if (value >= 1e12) next.amount = 'Valor muito alto.'
    if (!date) next.date = 'Informe a data.'
    if (!categoryId) next.category_id = 'Escolha uma categoria.'
    if (notes.length > 1000) next.notes = 'Máximo de 1000 caracteres.'
    return next
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return
    const payload = {
      type,
      description: description.trim(),
      amount: parseMoney(amount),
      date,
      category_id: categoryId,
      notes: notes.trim() || null,
    }
    setSaving(true)
    try {
      const saved = editing
        ? await transactionService.update(transaction!.id, payload)
        : await transactionService.create(payload)
      toast.success(editing ? 'Transação atualizada.' : 'Transação cadastrada.')
      onSaved(saved)
      onClose()
    } catch (err) {
      setErrors(getFieldErrors(err))
      toast.error(getErrorMessage(err, 'Não foi possível salvar a transação.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar transação' : 'Nova transação'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="transaction-form" loading={saving}>
            {editing ? 'Salvar alterações' : 'Cadastrar'}
          </Button>
        </>
      }
    >
      <form id="transaction-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div role="radiogroup" aria-label="Tipo de transação" className="grid w-full grid-cols-2 gap-2">
          {TYPE_OPTIONS.map((option) => {
            const selected = type === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setType(option.value)}
                className={cn(
                  'h-10 rounded-full border text-sm font-semibold transition-colors',
                  selected
                    ? option.value === 'income'
                      ? 'border-transparent bg-accent-soft text-accent-text'
                      : 'border-transparent bg-expense-soft text-expense-text'
                    : 'border-border bg-surface-2 text-muted hover:border-border-strong hover:text-fg',
                )}
              >
                {option.label}
              </button>
            )
          })}
        </div>
        <Field label="Descrição" error={errors.description}>
          {(id) => (
            <Input id={id} value={description} maxLength={160} onChange={(e) => setDescription(e.target.value)} placeholder={type === 'expense' ? 'Ex.: Supermercado' : 'Ex.: Salário'} invalid={!!errors.description} />
          )}
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Valor (R$)" error={errors.amount}>
            {(id) => (
              <Input id={id} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" invalid={!!errors.amount} className="tabular" />
            )}
          </Field>
          <Field label="Data" error={errors.date}>
            {(id) => <Input id={id} type="date" value={date} onChange={(e) => setDate(e.target.value)} invalid={!!errors.date} />}
          </Field>
        </div>
        <Field label="Categoria" error={errors.category_id}>
          {(id) =>
            options.length === 0 ? (
              <p className="text-sm text-muted">
                Nenhuma categoria de {type === 'expense' ? 'despesa' : 'receita'}.{' '}
                <Link to="/categorias" className="text-fg underline underline-offset-4" onClick={onClose}>
                  Criar categoria
                </Link>
              </p>
            ) : (
              <Select id={id} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} invalid={!!errors.category_id}>
                <option value="">Selecione…</option>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )
          }
        </Field>
        <Field label="Observações (opcional)" error={errors.notes}>
          {(id) => <Textarea id={id} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} invalid={!!errors.notes} />}
        </Field>
      </form>
    </Modal>
  )
}
