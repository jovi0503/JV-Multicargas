/**
 * Troca a senha de uma conta e derruba as sessoes abertas.
 *
 *   EMAIL=... OLD_PASSWORD=... NEW_PASSWORD=... \
 *     node --env-file=.env scripts/change-password.mjs [--apply]
 *
 * O Firebase revoga os refresh tokens quando a senha muda, entao quem estava
 * logado para de renovar a sessao. O token de acesso JA emitido continua valido
 * ate expirar (no maximo 1 hora) — corte imediato so desabilitando a conta no
 * console, ou com Admin SDK, que este projeto nao usa de proposito.
 *
 * A senha NAO e ecoada. Confirma-se pelo login de prova no fim.
 */
import { initializeApp } from 'firebase/app'
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth'

const env = (k) => {
  const v = process.env[k]
  if (!v) throw new Error(`Falta ${k}`)
  return v
}

const EMAIL = env('EMAIL')
const OLD = env('OLD_PASSWORD')
const NEW = env('NEW_PASSWORD')
const APPLY = process.argv.includes('--apply')

if (NEW.length < 6) throw new Error('O Firebase exige no minimo 6 caracteres.')
if (NEW === OLD) throw new Error('A senha nova e igual a atual.')

const app = initializeApp({
  apiKey: env('VITE_FIREBASE_API_KEY'),
  authDomain: env('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: env('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: env('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: env('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: env('VITE_FIREBASE_APP_ID'),
})

const auth = getAuth(app)

// Login imediatamente antes: updatePassword exige autenticacao recente.
const { user } = await signInWithEmailAndPassword(auth, EMAIL, OLD)
console.log(`conta  ${EMAIL}`)
console.log(`uid    ${user.uid}`)
console.log(`nova   ${NEW.length} caracteres`)

if (!APPLY) {
  console.log('\n(simulacao — rode com --apply para trocar)')
  process.exit(0)
}

await updatePassword(user, NEW)
console.log('\n+ senha trocada; refresh tokens das outras sessoes revogados')

await signOut(auth)

const check = await signInWithEmailAndPassword(auth, EMAIL, NEW)
console.log(`+ login com a senha nova funciona (uid ${check.user.uid})`)

await signOut(auth)
try {
  await signInWithEmailAndPassword(auth, EMAIL, OLD)
  console.error('!! a senha ANTIGA ainda entra — a troca nao aplicou')
  process.exit(1)
} catch {
  console.log('+ senha antiga recusada')
}

process.exit(0)
