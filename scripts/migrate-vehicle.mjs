/**
 * Move tudo de um veiculo para o workspace de outro socio.
 *
 *   MIGRATE_PLATE=ABC1D23 \
 *   SOURCE_EMAIL=... SOURCE_PASSWORD=... \
 *   TARGET_EMAIL=... TARGET_PASSWORD=... \
 *   node --env-file=.env scripts/migrate-vehicle.mjs [--apply]
 *
 * Sem --apply so mostra o que faria.
 *
 * Autentica com o SDK cliente, alternando entre as duas contas: le como dono
 * da origem, escreve como dono do destino, apaga como dono da origem. Nenhuma
 * conta enxerga o workspace da outra em momento nenhum — se as Security Rules
 * estiverem certas isto funciona, e se estiverem erradas isto quebra, em vez
 * de mascarar o problema com privilegio de admin (mesma escolha do bootstrap).
 *
 * Os IDs dos documentos sao PRESERVADOS no destino. E o que mantem
 * vehicleId/driverId/tripId/categoryId apontando para o lugar certo sem
 * precisar reescrever referencia nenhuma.
 *
 * Ordem: copia tudo, confere a contagem, so entao apaga da origem. Se o
 * processo morrer no meio, o pior caso e dado duplicado — que da para limpar —
 * e nunca dado perdido.
 */
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  where,
} from 'firebase/firestore'

const env = (k) => {
  const v = process.env[k]
  if (!v) throw new Error(`Falta ${k}`)
  return v
}

const PLATE = env('MIGRATE_PLATE')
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

async function enter(email, password) {
  await signOut(auth).catch(() => {})
  const { user } = await signInWithEmailAndPassword(auth, email, password)
  const profile = await getDoc(doc(db, 'users', user.uid))
  const ids = profile.data()?.workspaceIds ?? []
  if (!ids.length) throw new Error(`${email} nao tem workspace`)
  return ids[0]
}

const col = (wsId, name) => collection(db, 'workspaces', wsId, name)

// ---------------------------------------------------------------- LER ORIGEM
const sourceWs = await enter(env('SOURCE_EMAIL'), env('SOURCE_PASSWORD'))

const vehicles = await getDocs(col(sourceWs, 'vehicles'))
const vehicle = vehicles.docs.find((v) => v.data().plate === PLATE)
if (!vehicle) throw new Error(`Nenhum veiculo com placa ${PLATE} na origem`)

console.log(`Origem   ${sourceWs}`)
console.log(`Veiculo  ${vehicle.data().name} (${PLATE}) — ${vehicle.id}\n`)

const byVehicle = async (name) => {
  const snap = await getDocs(query(col(sourceWs, name), where('vehicleId', '==', vehicle.id)))
  return snap.docs
}

const moving = {
  vehicles: [vehicle],
  trips: await byVehicle('trips'),
  revenues: await byVehicle('revenues'),
  expenses: await byVehicle('expenses'),
  fuelLogs: await byVehicle('fuelLogs'),
  maintenanceRecords: await byVehicle('maintenanceRecords'),
}

/*
 * Lancamento pode estar preso a viagem sem repetir o vehicleId. A consulta
 * acima nao pegaria esse caso, e ele ficaria orfao na origem apontando para
 * uma viagem que mudou de workspace.
 */
const tripIds = new Set(moving.trips.map((t) => t.id))
for (const name of ['revenues', 'expenses', 'fuelLogs']) {
  const already = new Set(moving[name].map((d) => d.id))
  const extra = (await getDocs(col(sourceWs, name))).docs.filter(
    (d) => !already.has(d.id) && d.data().tripId && tripIds.has(d.data().tripId)
  )
  if (extra.length) {
    console.log(`  + ${extra.length} ${name} vinculado(s) a viagem, sem vehicleId proprio`)
    moving[name].push(...extra)
  }
}

// Cadastros que os registros referenciam precisam existir no destino, senao a
// tela mostra "Nao informado" no lugar do nome.
const referenced = (field, ...groups) =>
  new Set(groups.flat().map((d) => d.data()[field]).filter(Boolean))

const driverIds = referenced('driverId', moving.trips, moving.expenses)
const clientIds = referenced('clientId', moving.trips, moving.revenues)
const categoryIds = referenced('categoryId', moving.expenses)

const pick = async (name, ids) => {
  if (!ids.size) return []
  const snap = await getDocs(col(sourceWs, name))
  return snap.docs.filter((d) => ids.has(d.id))
}

// Copiados, NAO movidos: o motorista pode dirigir os dois caminhoes e a
// categoria e compartilhada. Sumir da origem quebraria os registros que ficam.
const shared = {
  drivers: await pick('drivers', driverIds),
  clients: await pick('clients', clientIds),
  expenseCategories: await pick('expenseCategories', categoryIds),
}

console.log('MOVE (sai da origem):')
for (const [name, docs] of Object.entries(moving)) {
  if (!docs.length) continue
  const cents = docs.reduce((n, d) => n + (d.data().amountCents ?? 0), 0)
  console.log(`  ${name.padEnd(20)} ${String(docs.length).padStart(3)}` + (cents ? `   R$ ${(cents / 100).toFixed(2)}` : ''))
  for (const d of docs) {
    const x = d.data()
    console.log(
      `      ${(x.startDateKey ?? x.dateKey ?? '').padEnd(11)}` +
        `${(x.name ?? x.description ?? x.code ?? d.id).slice(0, 46)}`
    )
  }
}

console.log('\nCOPIA (fica nos dois):')
for (const [name, docs] of Object.entries(shared)) {
  if (docs.length) console.log(`  ${name.padEnd(20)} ${String(docs.length).padStart(3)}`)
}

if (!APPLY) {
  console.log('\n(simulacao — rode com --apply para executar)')
  process.exit(0)
}

// ------------------------------------------------------------ GRAVAR DESTINO
const snapshot = {}
for (const [name, docs] of [...Object.entries(shared), ...Object.entries(moving)]) {
  snapshot[name] = [...(snapshot[name] ?? []), ...docs.map((d) => ({ id: d.id, data: d.data() }))]
}

const targetWs = await enter(env('TARGET_EMAIL'), env('TARGET_PASSWORD'))
if (targetWs === sourceWs) throw new Error('Origem e destino sao o mesmo workspace.')
console.log(`\nDestino  ${targetWs}`)

let written = 0
for (const [name, docs] of Object.entries(snapshot)) {
  for (const { id, data } of docs) {
    await setDoc(doc(col(targetWs, name), id), data)
    written++
  }
}
console.log(`Gravados ${written} documentos no destino.`)

for (const name of Object.keys(snapshot)) {
  const n = (await getDocs(col(targetWs, name))).size
  console.log(`   ${name}: ${n} no destino`)
}

// ------------------------------------------------------------ APAGAR ORIGEM
await enter(env('SOURCE_EMAIL'), env('SOURCE_PASSWORD'))

let removed = 0
for (const [name, docs] of Object.entries(moving)) {
  for (const d of docs) {
    await deleteDoc(doc(col(sourceWs, name), d.id))
    removed++
  }
}
console.log(`\nRemovidos ${removed} documentos da origem (os compartilhados ficaram).`)
process.exit(0)
