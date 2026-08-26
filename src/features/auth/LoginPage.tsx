import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Navigate, useNavigate } from 'react-router'
import { CircleAlert, Truck } from 'lucide-react'
import { BRAND } from '@/constants/brand'
import { authErrorMessage } from './authErrors'
import { useAuth } from './useAuth'

const schema = z.object({
  name: z.string().optional(),
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres.'),
})

type FormValues = z.infer<typeof schema>

export function LoginPage({ mode }: { mode: 'signin' | 'signup' }) {
  const { user, loading, demoMode, signIn, signUp } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    // Campos em branco de proposito. Ate aqui existia um `defaultValues` lendo
    // VITE_APP_LOGIN_EMAIL/PASSWORD — e tudo que o Vite injeta com prefixo
    // VITE_ vai para o bundle em texto puro, entao a senha era publica para
    // qualquer pessoa com o link. Agora cada socio digita a propria credencial,
    // que e o que torna possivel saber QUEM esta logado (§104).
    defaultValues: { email: '', password: '' },
  })

  if (loading) return null
  if (user) return <Navigate to="/painel" replace />

  const signup = mode === 'signup'

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      if (signup) await signUp(values.name ?? '', values.email, values.password)
      else await signIn(values.email, values.password)
      navigate('/painel', { replace: true })
    } catch (error) {
      setFormError(authErrorMessage(error))
    }
  })

  return (
    <div className="grid min-h-screen place-items-center bg-sidebar px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary">
            <Truck className="size-5 text-white" strokeWidth={2.2} />
          </span>
          <div>
            <p className="text-lg leading-tight font-bold text-white">{BRAND.name}</p>
            <p className="font-mono text-[10px] tracking-widest text-white/40 uppercase">
              {BRAND.tagline}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-surface p-6">
          <h1 className="text-xl font-bold text-ink">
            {signup ? 'Criar conta' : 'Entrar'}
          </h1>
          <p className="mt-1 mb-5 text-sm text-muted">
            {signup
              ? 'Comece a acompanhar o lucro real das suas viagens.'
              : 'Acesse o painel da sua operação.'}
          </p>

          {demoMode && (
            <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Firebase não configurado. Preencha o arquivo <code>.env</code> com as
              credenciais do projeto e recarregue a página — sem isso não há login
              nem dados.
            </p>
          )}

          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            {signup && (
              <Field label="Nome" error={errors.name?.message}>
                <input
                  {...register('name')}
                  autoComplete="name"
                  className={inputClass}
                  placeholder="Seu nome"
                />
              </Field>
            )}

            <Field label="E-mail" error={errors.email?.message}>
              <input
                {...register('email')}
                type="email"
                autoComplete="email"
                className={inputClass}
                placeholder="voce@email.com"
              />
            </Field>

            <Field label="Senha" error={errors.password?.message}>
              <input
                {...register('password')}
                type="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                className={inputClass}
                placeholder="••••••"
              />
            </Field>

            {formError && (
              <p className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">
                <CircleAlert className="mt-0.5 size-4 shrink-0" />
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || demoMode}
              className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
            >
              {isSubmitting ? 'Aguarde...' : signup ? 'Criar conta' : 'Entrar'}
            </button>
          </form>

          {/* Sem link de cadastro: existe uma conta so, criada por script.
              Volta quando o cliente definir quem acessa o sistema. */}
          <p className="mt-5 text-center text-xs text-muted">
            Acesso restrito. Fale com o administrador para liberar um usuário.
          </p>
        </div>
      </div>
    </div>
  )
}

const inputClass =
  'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none placeholder:text-muted focus:border-blue'

function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  )
}
