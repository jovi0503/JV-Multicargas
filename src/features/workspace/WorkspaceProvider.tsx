import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db, isFirebaseConfigured } from '@/firebase/config'
import { BRAND } from '@/constants/brand'
import { useAuth } from '@/features/auth/useAuth'
import { WorkspaceContext } from './useWorkspace'

/**
 * Resolve em qual workspace a sessao escreve.
 *
 * O vinculo mora em `users/{uid}.workspaceIds` (§34). Sem esse campo nao da
 * para descobrir os workspaces de um usuario sem collectionGroup nos membros,
 * que custaria um indice e uma leitura a mais em todo login.
 *
 * MVP: usa o primeiro da lista. O seletor de workspace entra quando existir
 * alguem com mais de um.
 */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()

  const [workspaceId, setWorkspaceId] = useState<string | null>(null)
  const [name, setName] = useState<string>(BRAND.name)
  const [loading, setLoading] = useState(isFirebaseConfigured)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isFirebaseConfigured || !db) return
    if (authLoading) return

    if (!user) {
      setWorkspaceId(null)
      setLoading(false)
      return
    }

    let canceled = false
    setLoading(true)
    setError(null)

    async function resolve(uid: string) {
      const profile = await getDoc(doc(db!, 'users', uid))
      const ids: string[] = profile.data()?.workspaceIds ?? []

      if (!ids.length) {
        return { id: null, label: BRAND.name, message: 'sem-workspace' }
      }

      const workspace = await getDoc(doc(db!, 'workspaces', ids[0]))
      return {
        id: ids[0],
        label: (workspace.data()?.name as string | undefined) ?? BRAND.name,
        message: null,
      }
    }

    resolve(user.uid)
      .then((result) => {
        if (canceled) return
        setWorkspaceId(result.id)
        setName(result.label)
        setError(
          result.message === 'sem-workspace'
            ? 'Sua conta ainda não está vinculada a nenhuma empresa.'
            : null
        )
      })
      .catch(() => {
        if (canceled) return
        // §71 — nada de mensagem crua do Firebase na tela.
        setError('Não foi possível carregar os dados da empresa.')
      })
      .finally(() => {
        if (!canceled) setLoading(false)
      })

    return () => {
      canceled = true
    }
  }, [user, authLoading])

  const value = useMemo(
    () => ({
      workspaceId,
      name,
      loading,
      demoMode: !isFirebaseConfigured,
      error,
    }),
    [workspaceId, name, loading, error]
  )

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>
}
