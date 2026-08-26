/**
 * Renomeia o workspace da conta informada.
 *
 *   WS_EMAIL=... WS_PASSWORD=... WS_NAME="Sertao Transportes" \
 *     node --env-file=.env scripts/rename-workspace.mjs [--apply]
 *
 * O nome aparece na sidebar e na trilha da topbar, e as iniciais do avatar
 * saem dele — e o que diz ao socio de qual empresa e a tela (§104).
 */
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { doc, getDoc, getFirestore, serverTimestamp, updateDoc } from 'firebase/firestore'

const env = (k) => {
  const v = process.env[k]
  if (!v) throw new Error(`Falta ${k}`)
  return v
}

const NEW_NAME = env('WS_NAME')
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

const { user } = await signInWithEmailAndPassword(auth, env('WS_EMAIL'), env('WS_PASSWORD'))
const wsId = (await getDoc(doc(db, 'users', user.uid))).data()?.workspaceIds?.[0]
if (!wsId) throw new Error('Conta sem workspace.')

const ref = doc(db, 'workspaces', wsId)
const atual = (await getDoc(ref)).data()?.name

console.log(`workspace ${wsId}`)
console.log(`  de:   ${atual}`)
console.log(`  para: ${NEW_NAME}`)

if (!APPLY) {
  console.log('\n(simulacao — rode com --apply para gravar)')
  process.exit(0)
}

await updateDoc(ref, { name: NEW_NAME, updatedAt: serverTimestamp() })
console.log('\nRenomeado.')
process.exit(0)
