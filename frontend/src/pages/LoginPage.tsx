import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Form'
import { useAuth } from '@/hooks/useContexts'
import { getErrorMessage } from '@/services/api'
import { AuthLayout } from './AuthLayout'

export default function LoginPage() {
  const { login, sessionExpired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Informe e-mail e senha.')
      return
    }
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from && from !== '/login' ? from : '/', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível entrar.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Entrar"
      subtitle="Acesse sua conta para acompanhar suas finanças."
      footer={
        <>
          Não tem conta?{' '}
          <Link to="/cadastro" className="font-medium text-fg underline-offset-4 hover:underline">
            Criar conta
          </Link>
        </>
      }
    >
      {sessionExpired && !error && (
        <div className="mb-4 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-muted">
          Sua sessão expirou. Entre novamente.
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="E-mail">
          {(id) => (
            <Input id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" />
          )}
        </Field>
        <Field label="Senha">
          {(id) => (
            <Input id={id} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
        {error && (
          <p role="alert" className="rounded-md border border-expense/30 bg-expense/10 px-3 py-2 text-xs text-expense-text">
            {error}
          </p>
        )}
        <Button type="submit" loading={submitting} className="mt-1 w-full">
          Entrar
        </Button>
      </form>
    </AuthLayout>
  )
}
