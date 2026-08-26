import { createContext, useContext } from 'react'

export type WorkspaceState = {
  /** Toda escrita no Firestore precisa dele — e o primeiro segmento do caminho. */
  workspaceId: string | null
  name: string
  loading: boolean
  /** true quando nao ha Firebase: a app roda com o dataset de demonstracao */
  demoMode: boolean
  error: string | null
}

export const WorkspaceContext = createContext<WorkspaceState | null>(null)

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspace precisa estar dentro de <WorkspaceProvider>')
  return ctx
}

/**
 * Igual a useWorkspace, mas garante o id. Use nos hooks de dados, que nao
 * fazem sentido sem workspace — evita `workspaceId!` espalhado.
 */
export function useWorkspaceId(): string {
  const { workspaceId } = useWorkspace()
  if (!workspaceId) throw new Error('Nenhum workspace ativo')
  return workspaceId
}
