/**
 * Nome do PRODUTO — a plataforma, nao a transportadora que a usa.
 *
 * Aparece so antes do login, quando ainda nao se sabe de qual empresa e a
 * sessao. Depois de autenticado quem manda e o nome do workspace
 * (`useWorkspace().name`): cada cliente tem a sua transportadora, e um nome
 * fixo ali faria a tela de um exibir a marca do outro (§104).
 */
export const BRAND = {
  name: 'BS & Sertão',
  tagline: 'Gestão de Operações',
} as const

/**
 * Iniciais para o avatar, a partir do nome da empresa.
 *
 * "Sertao Transportes" -> ST, pelas iniciais das duas primeiras palavras.
 * "BS Multicargas" -> BS: quando a primeira palavra ja e uma sigla, ela vale
 * mais que a inicial da segunda — "BM" nao seria reconhecido por ninguem.
 */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '?'

  const [first] = words
  if (/^[A-ZÀ-Ý]{2,3}$/.test(first)) return first.slice(0, 2)

  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
}
