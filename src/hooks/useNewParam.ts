import { useEffect } from 'react'
import { useSearchParams } from 'react-router'

/**
 * Abre o formulário de criação quando a URL traz `?novo=1` — é o que faz o
 * botão "Novo Lançamento" da sidebar virar um clique só (§24).
 *
 * Limpa o parâmetro logo depois, com replace: senão o modal reabre a cada
 * volta do histórico e o F5 recria a mesma tela de criação.
 */
export function useNewParam(onOpen: () => void) {
  const [params, setParams] = useSearchParams()
  const shouldOpen = params.get('novo') === '1'

  useEffect(() => {
    if (!shouldOpen) return
    onOpen()
    setParams({}, { replace: true })
    // onOpen e recriado a cada render; incluir na lista reabriria em loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldOpen, setParams])
}
