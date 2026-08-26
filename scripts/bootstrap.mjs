/**
 * Cria a conta unica de acesso e o workspace inicial (§40, §75).
 *
 *   node --env-file=.env scripts/bootstrap.mjs
 *
 * Roda com o SDK cliente de proposito, nao com o Admin SDK: assim tudo o que
 * ele escreve passa pelas mesmas Security Rules que a aplicacao. Se este
 * script funciona, as regras estao corretas — e se elas quebrarem, ele quebra
 * junto, em vez de mascarar o problema com privilegio de admin.
 *
 * Idempotente: rodar de novo nao duplica nada.
 */
import { initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth'
import {
  doc,
  collection,
  getDoc,
  getFirestore,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'

const env = (key) => {
  const value = process.env[key]
  if (!value) throw new Error(`Falta ${key} no .env`)
  return value
}

/*
 * BOOTSTRAP_EMAIL/PASSWORD criam uma conta DIFERENTE da principal — e assim
 * que nasce o workspace do segundo socio, cada um dono do seu. Sem eles, cai
 * na conta do .env, e o script continua idempotente como antes.
 */
const EMAIL = process.env.BOOTSTRAP_EMAIL ?? env('VITE_APP_LOGIN_EMAIL')
const PASSWORD = process.env.BOOTSTRAP_PASSWORD ?? env('VITE_APP_LOGIN_PASSWORD')
const WORKSPACE_NAME = process.env.BOOTSTRAP_WORKSPACE_NAME ?? 'BS Multicargas'

const DEFAULT_CATEGORIES = [
  ['diesel', 'Diesel', 'operational', 'Fuel', '#F97316'],
  ['pedagio', 'Pedágio', 'operational', 'TicketCheck', '#2563EB'],
  ['motorista', 'Motorista', 'operational', 'UserRound', '#22C55E'],
  ['manutencao', 'Manutenção', 'operational', 'Wrench', '#EF4444'],
  ['pneus', 'Pneus', 'operational', 'CircleDot', '#8B5CF6'],
  ['alimentacao', 'Alimentação', 'operational', 'UtensilsCrossed', '#F59E0B'],
  ['estacionamento', 'Estacionamento', 'operational', 'ParkingCircle', '#64748B'],
  ['hospedagem', 'Hospedagem', 'operational', 'BedDouble', '#EC4899'],
  ['financiamento', 'Financiamento', 'fixed', 'Landmark', '#0EA5E9'],
  ['seguro', 'Seguro', 'fixed', 'ShieldCheck', '#14B8A6'],
  ['ipva', 'IPVA / Licenciamento', 'fixed', 'FileBadge', '#A855F7'],
  ['ferramentas', 'Ferramentas', 'extra', 'Hammer', '#84CC16'],
  ['multas', 'Multas', 'extra', 'TriangleAlert', '#DC2626'],
  ['impostos', 'Impostos', 'extra', 'Receipt', '#6366F1'],
  ['outros', 'Outros', 'extra', 'Ellipsis', '#94A3B8'],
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

async function signInOrCreate() {
  try {
    const { user } = await signInWithEmailAndPassword(auth, EMAIL, PASSWORD)
    console.log(`· conta ja existia — ${EMAIL}`)
    return user
  } catch (error) {
    if (error.code !== 'auth/invalid-credential' && error.code !== 'auth/user-not-found') {
      throw error
    }
  }

  const { user } = await createUserWithEmailAndPassword(auth, EMAIL, PASSWORD)
  await updateProfile(user, { displayName: WORKSPACE_NAME })
  console.log(`+ conta criada — ${EMAIL}`)
  return user
}

async function bootstrap() {
  const user = await signInOrCreate()
  const uid = user.uid

  const userRef = doc(db, 'users', uid)
  const existing = await getDoc(userRef)
  const alreadySetUp = existing.exists() && existing.data().workspaceIds?.length

  if (alreadySetUp) {
    console.log(`· workspace ja existia — ${existing.data().workspaceIds[0]}`)
    console.log('\nNada a fazer. Tudo pronto.')
    return
  }

  const workspaceRef = doc(collection(db, 'workspaces'))
  const now = serverTimestamp()

  /*
   * Dois commits, nao um.
   *
   * As rules avaliam exists()/get() contra o estado JA COMMITADO. Dentro de
   * um batch o documento de membro ainda nao existe, entao canWrite() da
   * falso e qualquer escrita dentro do workspace e recusada — inclusive as
   * categorias. O vinculo de membro precisa estar gravado ANTES.
   *
   * Vale para a aplicacao tambem: ao criar um workspace, commitar o membro
   * primeiro e so depois popular o conteudo.
   */
  const batch = writeBatch(db)

  batch.set(workspaceRef, {
    name: WORKSPACE_NAME,
    type: 'fleet',
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  })

  // O documento de membro e o que as rules consultam a cada leitura (§50).
  batch.set(doc(workspaceRef, 'members', uid), {
    userId: uid,
    role: 'owner',
    active: true,
    createdAt: now,
  })

  batch.set(userRef, {
    email: EMAIL,
    fullName: WORKSPACE_NAME,
    workspaceIds: [workspaceRef.id],
    createdAt: now,
    updatedAt: now,
  })

  await batch.commit()
  console.log(`+ workspace criado — ${workspaceRef.id}`)

  const categories = writeBatch(db)
  for (const [slug, name, kind, icon, color] of DEFAULT_CATEGORIES) {
    categories.set(doc(workspaceRef, 'expenseCategories', slug), {
      name,
      slug,
      kind,
      icon,
      color,
      active: true,
      isSystem: true,
      createdAt: now,
      updatedAt: now,
    })
  }
  await categories.commit()
  console.log(`+ ${DEFAULT_CATEGORIES.length} categorias padrao`)
  console.log('\nTudo pronto. As rules aceitaram todas as escritas.')
}

bootstrap()
  .then(() => process.exit(0))
  .catch((error) => {
    if (error.code === 'auth/operation-not-allowed') {
      console.error(
        '\nE-mail/senha nao esta ativado no console.\n' +
          'https://console.firebase.google.com/project/bs-multicargas/authentication/providers'
      )
    } else if (error.code === 'permission-denied') {
      // O Firestore devolve permission-denied tanto para regra recusada
      // quanto para billing desligado. Sem separar os dois, o erro manda
      // caçar bug em rules que estao corretas.
      const billing = /billing/i.test(error.message ?? '')
      console.error(
        billing
          ? '\nBilling desligado (ou ainda propagando, o que leva alguns minutos).\n' +
              'https://console.cloud.google.com/billing/enable?project=bs-multicargas'
          : '\nAs Security Rules recusaram a escrita.\n' +
              'Rode: npx firebase deploy --only firestore:rules'
      )
    } else {
      console.error('\n' + (error.code ?? '') + ' ' + error.message)
    }
    process.exit(1)
  })
