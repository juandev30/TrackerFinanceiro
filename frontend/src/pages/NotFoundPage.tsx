import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Card, EmptyState } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'

export default function NotFoundPage() {
  return (
    <Card>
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
