/**
 * Troca o e-mail de acesso de uma conta, preservando o UID.
 *
 *   OLD_EMAIL=... PASSWORD=... NEW_EMAIL=... \
 *     node --env-file=.env scripts/change-email.mjs [--apply]
 *
 * Preservar o UID e o ponto: workspace, membro e `users/{uid}` continuam
 * apontando para a mesma conta. Criar uma conta nova exigiria refazer o
 * vinculo de membro e o workspaceIds, com risco de deixar orfao no meio.
 */
import { initializeApp } from 'firebase/app'
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateEmail,
  verifyBeforeUpdateEmail,
} from 'firebase/auth'
import { doc, getDoc, getFirestore, serverTimestamp, updateDoc } from 'firebase/firestore'

const env = (k) => {
  const v = process.env[k]
  if (!v) throw new Error(`Falta ${k}`)
  return v
}

const OLD = env('OLD_EMAIL')
const NEW = env('NEW_EMAIL')
const PASSWORD = env('PASSWORD')
const APPLY = process.argv.includes('--apply')

const app = initializeApp({
  apiKey: env('VITE_FIREBASE_API_KEY'),
  authDomain: env('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: env('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: env('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: env('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: env('VITE_FIREBASE_APP_ID'),
})

const auth = getAuth(app)
const db = getFirestore(app)

const { user } = await signInWithEmailAndPassword(auth, OLD, PASSWORD)
const profile = await getDoc(doc(db, 'users', user.uid))
const workspaceId = profile.data()?.workspaceIds?.[0]

console.log(`conta     ${OLD}`)
console.log(`uid       ${user.uid}`)
console.log(`workspace ${workspaceId ?? '(nenhum)'}`)
console.log(`novo      ${NEW}`)

if (!APPLY) {
  console.log('\n(simulacao — rode com --apply para trocar)')
  process.exit(0)
}

try {
  await updateEmail(user, NEW)
  console.log('\n+ e-mail trocado no Firebase Auth')
} catch (error) {
  if (error.code === 'auth/operation-not-allowed') {
    /*
     * Projetos com "Email enumeration protection" ligada recusam updateEmail
     * direto e exigem que o dono do endereco NOVO confirme por link. Nao da
     * para contornar por script — e o objetivo da protecao.
     */
    await verifyBeforeUpdateEmail(user, NEW)
    console.error(
      `\n! O projeto exige confirmacao. Um link foi enviado para ${NEW}.\n` +
        `  O e-mail so troca depois que alguem abrir esse link.\n` +
        `  Alternativa: trocar direto no console do Firebase Authentication.`
    )
    process.exit(2)
  }
  throw error
}

// O campo `email` em users/{uid} e informativo, mas deixar o antigo ali vira
// pista falsa na proxima vez que alguem for conferir quem e a conta.
await updateDoc(doc(db, 'users', user.uid), { email: NEW, updatedAt: serverTimestamp() })
console.log('+ users/{uid}.email atualizado')

// Prova real: a credencial nova funciona?
await signOut(auth)
const check = await signInWithEmailAndPassword(auth, NEW, PASSWORD)
console.log(`+ login com ${NEW} funciona (uid ${check.user.uid})`)
if (check.user.uid !== user.uid) {
  console.error('!! UID mudou — isso nao deveria acontecer')
  process.exit(1)
}

process.exit(0)
