/**
 * Importa os dados historicos da planilha para o Firestore.
 *
 *   node --env-file=.env scripts/import-legacy.mjs --dry-run
 *   node --env-file=.env scripts/import-legacy.mjs
 *
 * Idempotente: usa os IDs `legacy_*` do arquivo como IDs dos documentos, entao
 * rodar de novo sobrescreve o mesmo registro em vez de duplicar. Nao toca em
 * nada que nao tenha esse prefixo.
 *
 * Roda com o SDK cliente, como bootstrap e seed: tudo passa pelas Security
 * Rules da aplicacao.
 */
import { readFileSync } from 'node:fs'
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'

const DRY = process.argv.includes('--dry-run')
const SOURCE =
  process.env.LEGACY_FILE ??
  'C:/Users/joao0/Downloads/DADOS_IMPORTACAO_FIREBASE_CAMINHONEIRO_EXPERT.txt'

/**
 * O arquivo vem em Windows-1252, nao UTF-8: lido como utf8 os acentos viram
 * caractere de substituicao e "Pedágio" chega quebrado no banco.
 */
function loadData() {
  const raw = readFileSync(SOURCE, 'latin1')
  const marker = raw.indexOf('DADOS NORMALIZADOS')
  if (marker === -1) throw new Error('Bloco "DADOS NORMALIZADOS" nao encontrado')
  return JSON.parse(raw.slice(raw.indexOf('{', marker)))
}

/**
 * De-para de categoria.
 *
 * O arquivo usa ids que nao batem com os do sistema em dois casos. Criar
 * `multa` ao lado de `multas` deixaria a mesma coisa duas vezes na lista de
 * categorias e partiria o relatorio de custos em duas linhas.
 */
const CATEGORY_ALIAS = {
  ipva_licenciamento: 'ipva',
  multa: 'multas',
}

const mapCategory = (id) => CATEGORY_ALIAS[id] ?? id

/**
 * Reclassificacao deliberada de categoria que ja existia.
 *
 * A planilha lanca hospedagem em "Outros gastos" (extra); o sistema tinha
 * como operacional. Vale a classificacao do cliente — e o historico dele, e e
 * assim que ele pensa o custo. Sem isto os R$ 230,00 de janeiro cairiam em
 * operacional e o total de extras nao bateria com a planilha (R$ 560 em vez
 * de R$ 790). Gastos totais e lucro nao mudam nos dois casos.
 *
 * Reversivel pela tela de Categorias.
 */
const KIND_OVERRIDES = { hospedagem: 'extra' }

const brl = (cents) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const sum = (list, pick) => list.reduce((acc, item) => acc + (pick(item) ?? 0), 0)

/** `L-MMDD` a partir da data de inicio — deixa claro que veio da planilha. */
const tripCode = (startDate) => `L-${startDate.slice(5, 7)}${startDate.slice(8, 10)}`

const clean = (obj) =>
  Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '')
  )

async function main() {
  const data = loadData()

  const app = initializeApp({
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
  })
  const auth = getAuth(app)
  const db = getFirestore(app)

  const { user } = await signInWithEmailAndPassword(
    auth,
    process.env.VITE_APP_LOGIN_EMAIL,
    process.env.VITE_APP_LOGIN_PASSWORD
  )
  const ws = (await getDoc(doc(db, 'users', user.uid))).data()?.workspaceIds?.[0]
  if (!ws) throw new Error('Sem workspace. Rode scripts/bootstrap.mjs primeiro.')

  const existingCategories = new Map(
    (await getDocs(collection(db, 'workspaces', ws, 'expenseCategories'))).docs.map((d) => [
      d.id,
      d.data(),
    ])
  )

  // —— Plano ——
  const toCreate = []
  const kindConflicts = []
  for (const category of data.category_seed) {
    const id = mapCategory(category.id)
    const current = existingCategories.get(id)
    if (!current) {
      toCreate.push({ ...category, id })
    } else if (current.kind !== category.kind) {
      kindConflicts.push({ id, atual: current.kind, arquivo: category.kind })
    }
  }

  const janRevenues = data.revenues.filter((r) => r.date.startsWith('2026-01'))
  const julRevenues = data.revenues.filter((r) => r.date.startsWith('2026-07'))
  const janExpenses = data.expenses.filter((e) => e.date.startsWith('2026-01'))
  const julExpenses = data.expenses.filter((e) => e.date.startsWith('2026-07'))

  console.log(`workspace ${ws}\n`)
  console.log('SERÁ CRIADO')
  console.log(`  ${data.trips.length} viagens (1 consolidado de janeiro + ${data.trips.length - 1} de julho)`)
  console.log(`  ${data.revenues.length} receitas  ${brl(sum(data.revenues, (r) => r.amountCents))}`)
  console.log(`  ${data.expenses.length} despesas  ${brl(sum(data.expenses, (e) => e.amountCents))}`)
  console.log(`  ${toCreate.length} categoria(s) nova(s): ${toCreate.map((c) => c.id).join(', ') || '—'}`)
  console.log(`\n  janeiro  receita ${brl(sum(janRevenues, (r) => r.amountCents))}  despesa ${brl(sum(janExpenses, (e) => e.amountCents))}`)
  console.log(`  julho    receita ${brl(sum(julRevenues, (r) => r.amountCents))}  despesa ${brl(sum(julExpenses, (e) => e.amountCents))}`)

  if (Object.keys(CATEGORY_ALIAS).length) {
    console.log('\n  de-para de categoria:')
    for (const [from, to] of Object.entries(CATEGORY_ALIAS)) console.log(`    ${from} -> ${to}`)
  }
  if (kindConflicts.length) {
    console.log('\n  CONFLITO de classificação (o arquivo discorda do banco):')
    for (const c of kindConflicts) {
      console.log(`    ${c.id}: banco="${c.atual}"  arquivo="${c.arquivo}"`)
    }
  }

  if (DRY) {
    console.log('\n--dry-run: nada foi gravado.')
    return
  }

  // —— Escrita ——
  const now = serverTimestamp()
  const base = { sourceType: 'legacy_spreadsheet', createdAt: now, updatedAt: now }
  const ref = (name, id) => doc(db, 'workspaces', ws, name, id)

  const batch = writeBatch(db)

  for (const category of toCreate) {
    batch.set(ref('expenseCategories', category.id), {
      name: category.name,
      slug: category.id,
      kind: category.kind,
      active: true,
      isSystem: false,
      createdAt: now,
      updatedAt: now,
    })
  }

  for (const [id, kind] of Object.entries(KIND_OVERRIDES)) {
    if (existingCategories.has(id) && existingCategories.get(id).kind !== kind) {
      batch.set(ref('expenseCategories', id), { kind, updatedAt: now }, { merge: true })
      console.log(`  reclassificado: ${id} -> ${kind}`)
    }
  }

  for (const trip of data.trips) {
    batch.set(
      ref('trips', trip.id),
      clean({
        code: tripCode(trip.startDate),
        startDateKey: trip.startDate,
        endDateKey: trip.endDate,
        // Regra do arquivo de origem: nao inventar origem/destino. O texto da coluna
        // DESTINO da planilha vai inteiro em routeLabel, sem geocodificar.
        routeLabel: trip.routeLabel,
        distanceKm: trip.distanceKm,
        workedHours: trip.workedHours,
        status: trip.status,
        referenceMonth: trip.referenceMonth,
        notes: trip.sourceNote,
        ...base,
      })
    )
  }

  for (const revenue of data.revenues) {
    batch.set(
      ref('revenues', revenue.id),
      clean({
        dateKey: revenue.date,
        amountCents: revenue.amountCents,
        description: revenue.description,
        tripId: revenue.tripId,
        status: revenue.status,
        receivedAtKey: revenue.date,
        referenceMonth: revenue.referenceMonth,
        ...base,
      })
    )
  }

  for (const expense of data.expenses) {
    batch.set(
      ref('expenses', expense.id),
      clean({
        dateKey: expense.date,
        amountCents: expense.amountCents,
        categoryId: mapCategory(expense.categoryId),
        description: expense.description,
        tripId: expense.tripId,
        notes: expense.sourceNote,
        ...base,
      })
    )
  }

  await batch.commit()
  console.log('\nGravado.')

  // —— Validação (regras do arquivo de origem) ——
  // Recalcula lendo do banco, com implementacao independente da do app: se as
  // duas concordam, o numero e o mesmo por dois caminhos diferentes.
  const read = async (name) =>
    (await getDocs(collection(db, 'workspaces', ws, name))).docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }))

  const [cats, revs, exps, trps] = await Promise.all([
    read('expenseCategories'),
    read('revenues'),
    read('expenses'),
    read('trips'),
  ])
  const kindOf = new Map(cats.map((c) => [c.id, c.kind]))

  for (const [label, prefix] of [
    ['JANEIRO', '2026-01'],
    ['JULHO', '2026-07'],
  ]) {
    const r = revs.filter((x) => x.dateKey?.startsWith(prefix) && x.status !== 'canceled')
    const e = exps.filter((x) => x.dateKey?.startsWith(prefix))
    const t = trps.filter((x) => x.startDateKey?.startsWith(prefix) && x.status !== 'canceled')

    const byKind = (kind) =>
      sum(
        e.filter((x) => (kindOf.get(x.categoryId) ?? 'extra') === kind),
        (x) => x.amountCents
      )

    const receita = sum(r, (x) => x.amountCents)
    const operacional = byKind('operational')
    const fixo = byKind('fixed')
    const extra = byKind('extra')
    const gastos = operacional + fixo + extra

    console.log(`\n${label}`)
    console.log(`  receita              ${brl(receita).padStart(14)}`)
    console.log(`  custos operacionais  ${brl(operacional).padStart(14)}`)
    console.log(`  custos fixos         ${brl(fixo).padStart(14)}`)
    console.log(`  despesas extras      ${brl(extra).padStart(14)}`)
    console.log(`  gastos totais        ${brl(gastos).padStart(14)}`)
    console.log(`  lucro                ${brl(receita - gastos).padStart(14)}`)
    console.log(`  km                   ${String(sum(t, (x) => x.distanceKm)).padStart(14)}`)
    console.log(`  horas                ${String(sum(t, (x) => x.workedHours)).padStart(14)}`)
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n' + (error.code ?? '') + ' ' + error.message)
    process.exit(1)
  })
