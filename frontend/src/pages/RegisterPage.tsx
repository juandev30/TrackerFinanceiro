import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Form'
import { useAuth } from '@/hooks/useContexts'
import { getErrorMessage, getFieldErrors } from '@/services/api'
import { AuthLayout } from './AuthLayout'

import { validatePassword } from '@/utils/validation'

type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm', string>>

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  function validate(): Errors {
    const next: Errors = {}
    if (form.name.trim().length < 2) next.name = 'Informe seu nome.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'E-mail inválido.'
    next.password = validatePassword(form.password)
    if (form.confirm !== form.password) next.confirm = 'As senhas não coincidem.'
    return Object.fromEntries(Object.entries(next).filter(([, v]) => v)) as Errors
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return
    setSubmitting(true)
    try {
      await register(form.name.trim(), form.email.trim(), form.password)
      navigate('/', { replace: true })
    } catch (err) {
      const fieldErrors = getFieldErrors(err)
      setErrors(fieldErrors)
      setFormError(Object.keys(fieldErrors).length ? null : getErrorMessage(err, 'Não foi possível criar a conta.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Criar conta"
      subtitle="Comece a organizar suas finanças em menos de um minuto."
      footer={
        <>
          Já tem conta?{' '}
          <Link to="/login" className="font-medium text-fg underline-offset-4 hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Nome" error={errors.name}>
          {(id) => <Input id={id} autoComplete="name" value={form.name} onChange={set('name')} invalid={!!errors.name} />}
        </Field>
        <Field label="E-mail" error={errors.email}>
          {(id) => <Input id={id} type="email" autoComplete="email" value={form.email} onChange={set('email')} invalid={!!errors.email} />}
        </Field>
        <Field label="Senha" error={errors.password} hint="Mínimo de 8 caracteres, com letras e números.">
          {(id) => (
            <Input id={id} type="password" autoComplete="new-password" value={form.password} onChange={set('password')} invalid={!!errors.password} />
          )}
        </Field>
        <Field label="Confirmar senha" error={errors.confirm}>
          {(id) => (
            <Input id={id} type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} invalid={!!errors.confirm} />
          )}
        </Field>
        {formError && (
          <p role="alert" className="rounded-md border border-expense/30 bg-expense/10 px-3 py-2 text-xs text-expense-text">
            {formError}
          </p>
        )}
        <Button type="submit" loading={submitting} className="mt-1 w-full">
          Criar conta
        </Button>
      </form>
    </AuthLayout>
  )
}
