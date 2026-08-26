import { createContext, useContext } from 'react'

export type SessionUser = {
  uid: string
  email: string | null
  displayName: string | null
}

export type AuthState = {
  user: SessionUser | null
  loading: boolean
  /** true quando nao ha Firebase configurado e a app roda com dados de demo */
  demoMode: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}
