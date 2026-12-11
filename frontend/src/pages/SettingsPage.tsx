import { useState, type FormEvent } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Field, Input } from '@/components/ui/Form'
import { ConfirmDialog } from '@/components/ui/Modal'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useAuth, useTheme, useToast } from '@/hooks/useContexts'
import { userService } from '@/services'
import { getErrorMessage } from '@/services/api'
import { validatePassword } from '@/utils/validation'

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const toast = useToast()

  const [name, setName] = useState(user?.name ?? '')
  const [savingName, setSavingName] = useState(false)
  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' })
  const [pwdErrors, setPwdErrors] = useState<Record<string, string>>({})
  const [savingPwd, setSavingPwd] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function saveName(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return toast.error('Informe um nome com ao menos 2 caracteres.')
    setSavingName(true)
    try {
      setUser(await userService.updateProfile(name.trim()))
      toast.success('Perfil atualizado.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSavingName(false)
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault()
    const errors: Record<string, string> = {}
    if (!pwd.current) errors.current = 'Informe a senha atual.'
    const strength = validatePassword(pwd.next)
    if (strength) errors.next = strength
    if (pwd.next !== pwd.confirm) errors.confirm = 'As senhas não coincidem.'
    setPwdErrors(errors)
    if (Object.keys(errors).length) return
    setSavingPwd(true)
    try {
      await userService.changePassword(pwd.current, pwd.next)
      setPwd({ current: '', next: '', confirm: '' })
      toast.success('Senha alterada.')
    } catch (err) {
      setPwdErrors({ current: getErrorMessage(err) })
    } finally {
      setSavingPwd(false)
    }
  }

  async function deleteAccount() {
    setDeleting(true)
    try {
      await userService.deleteAccount()
      toast.success('Conta excluída.')
      logout()
    } catch (err) {
      toast.error(getErrorMessage(err))
      setDeleting(false)
    }
  }

  return (
    <>
      <PageHeader title="Configurações" description="Gerencie seu perfil, segurança e preferências." />
      <div className="flex max-w-2xl flex-col gap-5">
        <Card>
          <CardHeader title="Perfil" description={user?.email} />
          <form onSubmit={saveName} className="flex flex-col gap-3 p-5 pt-4 sm:flex-row sm:items-end">
            <Field label="Nome" className="flex-1">
              {(id) => <Input id={id} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Button type="submit" variant="secondary" loading={savingName} disabled={name.trim() === user?.name}>
              Salvar
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Aparência" description="O tema escuro é o padrão." />
          <div className="p-5 pt-4">
            <SegmentedControl
              ariaLabel="Tema"
              value={theme}
              onChange={(v) => v !== theme && toggle()}
              options={[
                { value: 'dark', label: 'Escuro' },
                { value: 'light', label: 'Claro' },
              ]}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Alterar senha" />
          <form onSubmit={savePassword} className="flex flex-col gap-4 p-5 pt-4" noValidate>
            <Field label="Senha atual" error={pwdErrors.current}>
              {(id) => <Input id={id} type="password" autoComplete="current-password" value={pwd.current} onChange={(e) => setPwd({ ...pwd, current: e.target.value })} invalid={!!pwdErrors.current} />}
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nova senha" error={pwdErrors.next}>
                {(id) => <Input id={id} type="password" autoComplete="new-password" value={pwd.next} onChange={(e) => setPwd({ ...pwd, next: e.target.value })} invalid={!!pwdErrors.next} />}
              </Field>
              <Field label="Confirmar nova senha" error={pwdErrors.confirm}>
                {(id) => <Input id={id} type="password" autoComplete="new-password" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} invalid={!!pwdErrors.confirm} />}
              </Field>
            </div>
            <div>
              <Button type="submit" variant="secondary" loading={savingPwd}>
                Alterar senha
              </Button>
            </div>
          </form>
        </Card>

        <Card className="border-expense/40 bg-surface">
          <CardHeader title="Excluir conta" description="Remove permanentemente sua conta e todos os seus dados financeiros." />
          <div className="p-5 pt-4">
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Excluir minha conta
            </Button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir conta"
        message="Todas as suas transações, categorias e metas serão apagadas permanentemente. Esta ação não pode ser desfeita."
        confirmLabel="Excluir conta"
        loading={deleting}
        onConfirm={deleteAccount}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  )
}
