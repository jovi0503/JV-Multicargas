import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
} from 'firebase/auth'
import { auth, isFirebaseConfigured } from '@/firebase/config'
import { AuthContext, type SessionUser } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  // Sem Firebase nao ha sessao: deixar entrar com usuario falso so adiava o
  // erro para dentro do app, onde toda consulta falha sem explicar por que.
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(isFirebaseConfigured)

  useEffect(() => {
    if (!auth) return
    return onAuthStateChanged(auth, (fbUser) => {
      setUser(
        fbUser
          ? {
              uid: fbUser.uid,
              email: fbUser.email,
              displayName: fbUser.displayName,
            }
          : null
      )
      setLoading(false)
    })
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      demoMode: !isFirebaseConfigured,
      async signIn(email: string, password: string) {
        if (!auth) throw new Error('demo')
        await signInWithEmailAndPassword(auth, email, password)
      },
      async signUp(name: string, email: string, password: string) {
        if (!auth) throw new Error('demo')
        const credential = await createUserWithEmailAndPassword(auth, email, password)
        await updateProfile(credential.user, { displayName: name })
      },
      async signOut() {
        if (!auth) return
        await fbSignOut(auth)
      },
      async resetPassword(email: string) {
        if (!auth) throw new Error('demo')
        await sendPasswordResetEmail(auth, email)
      },
    }),
    [user, loading]
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
