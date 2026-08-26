import { Construction } from 'lucide-react'
import { PageHeader } from './layout/PageHeader'
import { Card } from './ui/Card'
import { EmptyState } from './ui/states'

/**
 * Rota ja navegavel, tela ainda nao construida.
 * Existe para a navegacao do §5/§56 estar completa desde a Fase 1 — sem
 * link morto e sem tela em branco.
 */
export function PlaceholderPage({
  title,
  subtitle,
  /** Rota inexistente nao e tela por construir — a mensagem muda. */
  message = 'Tela não implementada.',
}: {
  title: string
  subtitle?: string
  message?: string
}) {
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <Card>
        {/* Sem referencia a fase nem ao especificacao: quem le esta tela e o
            cliente, e o plano de desenvolvimento nao diz nada a ele. */}
        <EmptyState icon={Construction} title={message} />
      </Card>
    </>
  )
}
