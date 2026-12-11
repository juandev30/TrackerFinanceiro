import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Card, EmptyState } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'

export default function NotFoundPage() {
  return (
    <Card className="mx-auto max-w-xl py-6">
      <p aria-hidden className="tabular pt-6 text-center text-6xl font-semibold tracking-tight text-subtle">
        404
      </p>
      <EmptyState
        icon={Compass}
        title="Página não encontrada"
        description="O endereço acessado não existe."
        action={
          <Link to="/">
            <Button variant="secondary">Voltar ao dashboard</Button>
          </Link>
        }
      />
    </Card>
  )
}
