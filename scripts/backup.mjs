/**
 * Dump completo do workspace para um JSON local.
 *
 *   node --env-file=.env scripts/backup.mjs
 *   node --env-file=.env scripts/backup.mjs backups/antes-da-migracao.json
 *
 * Roda com o SDK cliente, entao le exatamente o que a aplicacao enxerga: se as
 * Security Rules bloqueiam algo, o backup nao mente dizendo que salvou.
 *
 * Timestamp vira string ISO no arquivo — JSON nao tem tipo de data.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { collection, doc, getDoc, getDocs, getFirestore, Timestamp } from 'firebase/firestore'

const env = (key) => {
  const value = process.env[key]
  if (!value) throw new Error(`Falta ${key} no .env`)
  return value
}

const COLLECTIONS = [
  'vehicles',
  'drivers',
  'clients',
  'trips',
  'revenues',
  'expenses',
  'expenseCategories',
  'fuelLogs',
  'maintenanceRecords',
  'monthlySummaries',
  'members',
]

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

const plain = (value) => {
  if (value instanceof Timestamp) return { __timestamp: value.toDate().toISOString() }
  if (Array.isArray(value)) return value.map(plain)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]))
  }
  return value
}

// BACKUP_EMAIL/PASSWORD permitem apontar o backup para outra conta —
// util quando existir mais de um workspace, cada um com seu dono.
const { user } = await signInWithEmailAndPassword(
  auth,
  process.env.BACKUP_EMAIL ?? env('VITE_APP_LOGIN_EMAIL'),
  process.env.BACKUP_PASSWORD ?? env('VITE_APP_LOGIN_PASSWORD')
)

const profile = await getDoc(doc(db, 'users', user.uid))
const workspaceIds = profile.data()?.workspaceIds ?? []
if (!workspaceIds.length) throw new Error('Conta sem workspace.')

const dump = { savedAt: new Date().toISOString(), uid: user.uid, workspaces: {} }

for (const workspaceId of workspaceIds) {
  const meta = await getDoc(doc(db, 'workspaces', workspaceId))
  const data = { meta: plain(meta.data()), collections: {} }

  for (const name of COLLECTIONS) {
    const snap = await getDocs(collection(db, 'workspaces', workspaceId, name))
    data.collections[name] = snap.docs.map((d) => ({ id: d.id, ...plain(d.data()) }))
  }

  dump.workspaces[workspaceId] = data
  const total = Object.values(data.collections).reduce((n, list) => n + list.length, 0)
  console.log(`${workspaceId} (${meta.data()?.name}) — ${total} documentos`)
  for (const [name, list] of Object.entries(data.collections)) {
    if (list.length) console.log(`   ${name}: ${list.length}`)
  }
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const out = resolve(process.argv[2] ?? `backups/backup-${stamp}.json`)
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(dump, null, 2), 'utf8')

console.log(`\nSalvo em ${out}`)
process.exit(0)
