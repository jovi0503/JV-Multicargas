/**
 * Popula o workspace com dados de desenvolvimento — §75.
 *
 *   node --env-file=.env scripts/seed.mjs
 *   node --env-file=.env scripts/seed.mjs --reset   # apaga o que semeou antes
 *
 * Roda com o SDK cliente, como o bootstrap: tudo passa pelas Security Rules.
 * Marca cada documento com `seed: true` para poder limpar depois sem levar
 * junto o que foi digitado a mao.
 */
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'

const RESET = process.argv.includes('--reset')

const env = (key) => {
  const value = process.env[key]
  if (!value) throw new Error(`Falta ${key} no .env`)
  return value
}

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

// PRNG com seed fixa: rodar de novo gera os mesmos numeros, entao da para
// comparar duas execucoes e enxergar se algum calculo mudou.
let s = 20260807
const rand = () => {
  s = (s + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const between = (min, max) => min + rand() * (max - min)
const pick = (items) => items[Math.floor(rand() * items.length)]
const cents = (reais) => Math.round(reais * 100)
const pad = (n) => String(n).padStart(2, '0')
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

const VEHICLES = [
  { name: 'Scania R450', plate: 'JQP2E47', brand: 'Scania', model: 'R450 A6x2', year: 2021, currentOdometerKm: 487320 },
  { name: 'Volvo FH 460', plate: 'RTB7H12', brand: 'Volvo', model: 'FH 460 6x2', year: 2019, currentOdometerKm: 731880 },
]
const DRIVERS = [
  { name: 'João Batista', phone: '(71) 99812-4455', cnhCategory: 'E' },
  { name: 'Cleber Souza', phone: '(75) 99640-7781', cnhCategory: 'E' },
]
const CLIENTS = [
  { name: 'Distribuidora Vale Verde', city: 'Feira de Santana', state: 'BA' },
  { name: 'Agro Cerrado Insumos', city: 'Barreiras', state: 'BA' },
  { name: 'Cerâmica São Judas', city: 'Itaberaba', state: 'BA' },
]
const POSTOS = ['Posto Graal', 'Posto Ipiranga BR-116', 'Posto Shell Rodovia', 'Posto Petrobras BR-324']

const ROUTES = [
  ['Salvador, BA', 'Itaberaba, BA', 258],
  ['Feira de Santana, BA', 'Vitória da Conquista, BA', 402],
  ['Salvador, BA', 'Barreiras, BA', 862],
  ['Ilhéus, BA', 'Salvador, BA', 464],
  ['Salvador, BA', 'Aracaju, SE', 356],
]

async function wipe(ws, name) {
  const found = await getDocs(query(collection(db, 'workspaces', ws, name), where('seed', '==', true)))
  for (const d of found.docs) await deleteDoc(d.ref)
  return found.size
}

async function main() {
  const { user } = await signInWithEmailAndPassword(
    auth,
    env('VITE_APP_LOGIN_EMAIL'),
    env('VITE_APP_LOGIN_PASSWORD')
  )
  const profile = await getDoc(doc(db, 'users', user.uid))
  const ws = profile.data()?.workspaceIds?.[0]
  if (!ws) throw new Error('Sem workspace. Rode scripts/bootstrap.mjs primeiro.')
  console.log('workspace', ws)

  const collections = [
    'revenues',
    'expenses',
    'fuelLogs',
    'maintenanceRecords',
    'trips',
    'vehicles',
    'drivers',
    'clients',
  ]
  let removed = 0
  for (const name of collections) removed += await wipe(ws, name)
  if (removed) console.log(`- ${removed} documentos de seed anteriores`)
  if (RESET) return console.log('\nLimpo. Nada semeado.')

  const now = serverTimestamp()
  const base = { seed: true, createdAt: now, updatedAt: now }
  const ref = (name) => doc(collection(db, 'workspaces', ws, name))

  const cadastros = writeBatch(db)
  const vehicleIds = VEHICLES.map((vehicle) => {
    const target = ref('vehicles')
    cadastros.set(target, { ...vehicle, active: true, ...base })
    return target.id
  })
  const driverIds = DRIVERS.map((driver) => {
    const target = ref('drivers')
    cadastros.set(target, { ...driver, active: true, ...base })
    return target.id
  })
  const clientIds = CLIENTS.map((client) => {
    const target = ref('clients')
    cadastros.set(target, { ...client, ...base })
    return target.id
  })
  await cadastros.commit()
  console.log(`+ ${vehicleIds.length} veículos, ${driverIds.length} motoristas, ${clientIds.length} clientes`)

  // O bootstrap cria a categoria com o SLUG como id do documento — sem
  // prefixo. Errar isso nao quebra nada visivelmente: a despesa entra como
  // "Sem categoria" e cai em `extra` no resumo, entao o total continua certo
  // e so a classificacao fica errada.
  const cat = (slug) => slug
  const today = new Date()

  // Odometro anda junto com as viagens, senao a coluna fica vazia e o
  // consumo entre dois tanques cheios nao tem como ser calculado.
  const odometer = Object.fromEntries(
    vehicleIds.map((id, i) => [id, VEHICLES[i].currentOdometerKm - 40_000])
  )

  const lancamentos = writeBatch(db)
  let revenueCount = 0
  let expenseCount = 0
  let tripCount = 0
  let fuelCount = 0
  let maintenanceCount = 0

  // Mes atual (ate hoje) e o mes anterior inteiro, para o painel ter com o
  // que comparar e o grafico de evolucao ter duas barras.
  for (const monthsBack of [1, 0]) {
    const first = new Date(today.getFullYear(), today.getMonth() - monthsBack, 1)
    const lastDay =
      monthsBack === 0
        ? today.getDate()
        : new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()

    const trips = monthsBack === 0 ? 5 : 9

    for (let i = 0; i < trips; i++) {
      const [origin, destination, km] = pick(ROUTES)
      const day = Math.max(1, Math.min(lastDay, Math.round(((i + 1) / trips) * lastDay)))
      const dateKey = key(new Date(first.getFullYear(), first.getMonth(), day))
      const vehicleId = pick(vehicleIds)
      const driverId = pick(driverIds)
      const clientId = pick(clientIds)
      const distance = Math.round(km * between(1.7, 2.05))
      const freight = Math.round(distance * between(5.4, 7.1))

      // A viagem e criada primeiro para que receita e despesa ja nascam
      // vinculadas — e o que faz a rentabilidade por viagem existir (§30).
      const tripRef = ref('trips')
      const days = distance > 1200 ? 2 : 1
      const endDay = Math.min(lastDay, day + days - 1)
      tripCount++
      lancamentos.set(tripRef, {
        code: `V-${String(tripCount).padStart(4, '0')}`,
        startDateKey: dateKey,
        endDateKey: key(new Date(first.getFullYear(), first.getMonth(), endDay)),
        origin,
        destination,
        clientId,
        vehicleId,
        driverId,
        distanceKm: distance,
        workedHours: Math.round(distance / between(52, 68)),
        status: 'completed',
        ...base,
      })

      lancamentos.set(ref('revenues'), {
        dateKey,
        tripId: tripRef.id,
        amountCents: cents(freight),
        description: `Frete ${origin} → ${destination}`,
        clientId,
        vehicleId,
        status: 'received',
        receivedAtKey: dateKey,
        ...base,
      })
      revenueCount++

      const spend = (slug, amount, description) => {
        lancamentos.set(ref('expenses'), {
          dateKey,
          amountCents: cents(Math.round(amount)),
          categoryId: cat(slug),
          description,
          tripId: tripRef.id,
          vehicleId,
          driverId,
          ...base,
        })
        expenseCount++
      }

      /*
       * Diesel entra como ABASTECIMENTO, nao como despesa solta (§18). O
       * abastecimento guarda litros e odometro; o dinheiro mora na despesa
       * vinculada. Semear os dois separados contaria o mesmo gasto duas vezes.
       */
      const liters = Math.round(distance / between(2.3, 2.8))
      const fuelTotal = cents(Math.round(liters * between(5.95, 6.55)))
      const fuelRef = ref('fuelLogs')
      const fuelExpenseRef = ref('expenses')

      lancamentos.set(fuelExpenseRef, {
        dateKey,
        amountCents: fuelTotal,
        categoryId: cat('diesel'),
        description: `Abastecimento — ${pick(POSTOS)}`,
        tripId: tripRef.id,
        vehicleId,
        sourceCollection: 'fuelLogs',
        sourceId: fuelRef.id,
        ...base,
      })
      odometer[vehicleId] += distance
      lancamentos.set(fuelRef, {
        dateKey,
        vehicleId,
        tripId: tripRef.id,
        odometerKm: odometer[vehicleId],
        liters,
        totalAmountCents: fuelTotal,
        stationName: pick(POSTOS),
        fullTank: true,
        expenseId: fuelExpenseRef.id,
        ...base,
      })
      fuelCount++
      expenseCount++
      spend('pedagio', distance * between(0.07, 0.14), 'Pedágios da rota')
      spend('alimentacao', between(65, 130), 'Alimentação em viagem')
      spend('motorista', freight * between(0.1, 0.14), 'Comissão do motorista')
      if (rand() < 0.3) spend('manutencao', between(320, 2400), 'Manutenção corretiva')
      if (rand() < 0.15) spend('multas', between(130, 880), 'Multa de trânsito')
    }

    // Custos fixos do mes (§26)
    const fixedKey = key(new Date(first.getFullYear(), first.getMonth(), Math.min(10, lastDay)))
    for (const [index, vehicleId] of vehicleIds.entries()) {
      lancamentos.set(ref('expenses'), {
        dateKey: fixedKey,
        amountCents: cents(index === 0 ? 7850 : 5420),
        categoryId: cat('financiamento'),
        description: `Parcela do financiamento — ${VEHICLES[index].name}`,
        vehicleId,
        ...base,
      })
      lancamentos.set(ref('expenses'), {
        dateKey: fixedKey,
        amountCents: cents(index === 0 ? 1290 : 1140),
        categoryId: cat('seguro'),
        description: `Seguro — ${VEHICLES[index].plate}`,
        vehicleId,
        ...base,
      })
      expenseCount += 2
    }
  }

  // Manutencoes: uma vencida por km e uma futura por data, para o card de
  // alerta do painel exercitar os dois criterios do §19.
  const manutencoes = [
    {
      monthsBack: 1,
      type: 'oleo',
      description: 'Troca de óleo e filtros',
      workshopName: 'Diesel Center Salvador',
      amount: 1840,
      odometerKm: 481_000,
      nextDueOdometerKm: 486_000,
    },
    {
      monthsBack: 0,
      type: 'freios',
      description: 'Revisão do sistema de freios',
      workshopName: 'Oficina Rodoviária BR-324',
      amount: 3260,
      odometerKm: 728_400,
      nextDueMonths: 2,
    },
    {
      monthsBack: 0,
      type: 'pneus',
      description: 'Rodízio de pneus (garantia)',
      workshopName: 'Pneus Bahia',
      amount: null,
      odometerKm: 730_100,
    },
  ]

  for (const [index, m] of manutencoes.entries()) {
    const when = new Date(today.getFullYear(), today.getMonth() - m.monthsBack, 12)
    if (when > today) when.setDate(today.getDate())
    const vehicleId = vehicleIds[index % vehicleIds.length]

    const recordRef = ref('maintenanceRecords')
    let expenseId = null

    if (m.amount) {
      const expenseRef = ref('expenses')
      expenseId = expenseRef.id
      lancamentos.set(expenseRef, {
        dateKey: key(when),
        amountCents: cents(m.amount),
        categoryId: cat('manutencao'),
        description: `${m.description}`,
        vendorName: m.workshopName,
        vehicleId,
        sourceCollection: 'maintenanceRecords',
        sourceId: recordRef.id,
        ...base,
      })
      expenseCount++
    }

    lancamentos.set(recordRef, {
      vehicleId,
      dateKey: key(when),
      odometerKm: m.odometerKm,
      type: m.type,
      description: m.description,
      workshopName: m.workshopName,
      ...(m.amount ? { amountCents: cents(m.amount) } : {}),
      ...(m.nextDueOdometerKm ? { nextDueOdometerKm: m.nextDueOdometerKm } : {}),
      ...(m.nextDueMonths
        ? {
            nextDueDateKey: key(
              new Date(today.getFullYear(), today.getMonth() + m.nextDueMonths, 12)
            ),
          }
        : {}),
      expenseId,
      ...base,
    })
    maintenanceCount++
  }

  await lancamentos.commit()
  console.log(`+ ${tripCount} viagens, ${revenueCount} receitas, ${expenseCount} despesas`)
  console.log(`+ ${fuelCount} abastecimentos, ${maintenanceCount} manutenções`)
  console.log('\nPronto. Abra /extrato para ver.')
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n' + (error.code ?? '') + ' ' + error.message)
    process.exit(1)
  })
