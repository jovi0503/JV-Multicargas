import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

/**
 * Modal sobre o <dialog> nativo.
 *
 * O elemento nativo ja entrega foco preso dentro do dialogo, Esc para fechar,
 * inerte no resto da pagina e camada de topo sem z-index. Reimplementar isso
 * em div daria umas 80 linhas e sairia pior em acessibilidade.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      // Dispara tambem no Esc, entao o estado nunca desencontra do DOM.
      onClose={onClose}
      onClick={(event) => {
        // Clique no backdrop: o alvo e o proprio <dialog>, nunca um filho.
        if (event.target === ref.current) onClose()
      }}
      className={cn(
        // m-auto: o <dialog> nativo se centraliza com margin auto, e o preflight
        // do Tailwind zera margin em tudo. Sem isto ele cola no canto superior
        // esquerdo — parece bug de posicionamento, e e o reset comendo a margem.
        // dvh e nao vh: no Safari do iPhone, 100vh e a altura SEM a barra de
        // endereco, entao um modal alto passa por baixo dela. dvh acompanha o
        // que esta realmente visivel, e o scroll da pagina fica travado
        // enquanto o dialog esta aberto, entao o valor nao oscila.
        'm-auto w-[calc(100vw-2rem)] max-h-[calc(100dvh-4rem)] rounded-2xl bg-surface p-0 text-ink backdrop:bg-navy/50',
        // open:flex e nao flex: `display` fixo venceria a regra do navegador
        // que esconde dialog sem [open], e o modal apareceria sempre.
        'open:flex open:flex-col',
        size === 'sm' && 'max-w-sm',
        size === 'md' && 'max-w-lg',
        size === 'lg' && 'max-w-2xl',
        // Para listar: cabe rota, data e valor sem apertar nenhum dos tres.
        size === 'xl' && 'max-w-4xl'
      )}
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-background"
        >
          <X className="size-4" />
        </button>
      </div>

      {/*
        Rola so o miolo: cabecalho e rodape ficam sempre visiveis, entao o
        botao Salvar nao some quando o formulario e longo.

        `flex-auto` e nao `flex-1`. O dialog tem so max-height, entao e um flex
        container de altura AUTOMATICA — e ai os dois motores discordam: com
        `flex-1` (flex-basis: 0) o Blink usa a altura do conteudo para medir o
        container, mas o WebKit colapsa o item. No iPhone o miolo sumia e
        sobrava so o cabecalho, com o resto cortado. `flex-auto` tira a base do
        proprio conteudo e funciona nos dois; com `min-h-0` ele ainda encolhe e
        rola quando bate no max-height.
      */}
      <div className="min-h-0 flex-auto overflow-y-auto px-5 py-5">{children}</div>

      {footer && (
        <div className="flex shrink-0 justify-end gap-2 border-t border-line px-5 py-4">
          {footer}
        </div>
      )}
    </dialog>
  )
}

/** §44/§91 — excluir sempre pede confirmacao. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Excluir',
  loading = false,
  destructive = true,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
  loading?: boolean
  destructive?: boolean
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-background disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              'rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60',
              destructive ? 'bg-danger hover:bg-red-700' : 'bg-primary hover:bg-primary-hover'
            )}
          >
            {loading ? 'Aguarde...' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-ink">{message}</p>
    </Modal>
  )
}
