/**
 * Tipos de dominio — §37 a §45.
 *
 * Duas decisoes que valem para todo o sistema:
 *
 * 1. Dinheiro em centavos inteiros (§46). Todo campo monetario termina em
 *    `Cents`. Reais so existem na borda do formulario e na formatacao.
 *
 * 2. A data de negocio e `dateKey` ("2026-08-07"), nao Timestamp. §92 manda
 *    guardar Timestamp, mas "data da despesa" e data de calendario, nao
 *    instante: um Timestamp de meia-noite local lido em UTC cai no dia
 *    anterior e o filtro "este mes" perde o dia 1. O Timestamp continua no
 *    documento (`createdAt`) para ordenacao; `dateKey` e o que se consulta.
 */

export type Id = string

/** §90 — auditoria */
export type Audit = {
  createdAt: Date
  updatedAt: Date
  createdBy?: Id
  updatedBy?: Id
}

export type Workspace = {
  id: Id
  name: string
  type: 'individual' | 'fleet'
  ownerId: Id
} & Audit

export type WorkspaceMember = {
  userId: Id
  role: 'owner' | 'admin' | 'driver'
  active: boolean
}

export type Vehicle = {
  id: Id
  name: string
  plate: string
  brand?: string
  model?: string
  year?: number
  currentOdometerKm?: number
  active: boolean
  notes?: string
} & Audit

export type Driver = {
  id: Id
  name: string
  phone?: string
  cpf?: string
  cnhNumber?: string
  cnhCategory?: string
  active: boolean
  notes?: string
} & Audit

export type Client = {
  id: Id
  name: string
  document?: string
  phone?: string
  email?: string
  city?: string
  state?: string
  notes?: string
} & Audit

/**
 * `day_off` (Folga) e o dia sem viagem: o motorista e o caminhao parados. Nao e
 * trabalho — fora de viagens realizadas, dias trabalhados e rankings — mas o que
 * se gasta nele (diaria, por exemplo) continua sendo despesa do periodo.
 */
export type TripStatus = 'planned' | 'in_progress' | 'completed' | 'day_off' | 'canceled'

export type Trip = {
  id: Id
  code: string
  name?: string
  startDateKey: string
  endDateKey?: string
  origin?: string
  destination?: string
  routeLabel?: string
  clientId?: Id
  vehicleId?: Id
  driverId?: Id
  distanceKm?: number
  workedHours?: number
  /** Peso da carga em toneladas. Informativo: nenhuma conta financeira usa. */
  weightTons?: number
  /**
   * Quanto o dono separa por km rodado para manutencao futura, em centavos.
   *
   * Guarda a TAXA, nao o total: o total e taxa x distanceKm, e gravar os dois
   * criaria duas versoes do mesmo numero para divergir quando o km fosse
   * corrigido (§88).
   *
   * Assim como o diesel estimado, isto NAO e dinheiro lancado — ver
   * `maintenanceReserveCents` em services/financial/tripCalculations.
   */
  maintenanceReservePerKmCents?: number
  status: TripStatus
  notes?: string
} & Audit

export type RevenueStatus = 'pending' | 'received' | 'overdue' | 'canceled'

export type Revenue = {
  id: Id
  dateKey: string
  amountCents: number
  description?: string
  clientId?: Id
  tripId?: Id
  vehicleId?: Id
  status: RevenueStatus
  receivedAtKey?: string
} & Audit

/** §17 — o tipo da categoria e o que classifica o gasto no resumo (§26) */
export type ExpenseCategoryKind = 'operational' | 'fixed' | 'extra'

export type ExpenseCategory = {
  id: Id
  name: string
  slug: string
  kind: ExpenseCategoryKind
  icon?: string
  color?: string
  active: boolean
  isSystem: boolean
} & Audit

export type Expense = {
  id: Id
  dateKey: string
  amountCents: number
  categoryId: Id
  description?: string
  vendorName?: string
  tripId?: Id
  vehicleId?: Id
  driverId?: Id
  notes?: string
  /**
   * Preenchidos quando a despesa nasceu de um abastecimento, manutencao ou
   * despesa fixa (§18). Marcam que o valor pertence a outro registro — editar
   * por aqui e sobrescrito na proxima edicao da origem.
   */
  sourceCollection?: 'fuelLogs' | 'maintenanceRecords' | 'recurringExpenses'
  sourceId?: Id
  /**
   * Mes de COMPETENCIA da despesa fixa ("2026-09"), so para
   * sourceCollection = recurringExpenses.
   *
   * Existe porque `dateKey` e a data em que o dinheiro saiu, e as duas
   * divergem: o financiamento de setembro pago em 2 de outubro tem
   * dateKey 2026-10-02 e sourceMonthKey 2026-09. Sem este campo, setembro
   * ficaria eternamente em aberto e outubro apareceria pago sem ter sido.
   */
  sourceMonthKey?: string
} & Audit

/**
 * Molde de uma despesa que se repete todo mes — financiamento, seguro,
 * rastreador, contabilidade.
 *
 * NAO e uma despesa: nao tem data nem valor realizado. As ocorrencias de cada
 * mes sao derivadas na hora (`recurringOccurrences.ts`), nunca gravadas. Isso
 * evita gerar doze documentos por ano por molde e evita a segunda fonte de
 * verdade que o §88 proibe — quem diz que o mes foi pago e a existencia da
 * despesa apontando para ca.
 */
export type RecurringExpense = {
  id: Id
  name: string
  categoryId: Id
  /** Valor de referencia; o realizado e confirmado no pagamento. */
  amountCents: number
  /** Dia do vencimento, 1 a 31. Mes curto usa o ultimo dia disponivel. */
  dueDay: number
  vehicleId?: Id
  vendorName?: string
  notes?: string
  active: boolean
  /** "2026-09" — antes disso a despesa nao existia, nao cobra retroativo. */
  startMonthKey: string
} & Audit

export type FuelLog = {
  id: Id
  dateKey: string
  vehicleId: Id
  tripId?: Id
  odometerKm?: number
  liters: number
  totalAmountCents: number
  stationName?: string
  /** Tanque cheio permite calcular consumo real entre dois abastecimentos */
  fullTank?: boolean
  /**
   * §18 — o abastecimento gera uma despesa Diesel e o dinheiro mora la.
   * Preco por litro NAO e guardado: e totalAmountCents / liters, dado
   * derivado nao se grava (§88). Guardar criaria uma terceira versao do
   * mesmo numero para divergir das outras duas.
   */
  expenseId?: Id | null
} & Audit

export type MaintenanceType =
  | 'oleo'
  | 'pneus'
  | 'freios'
  | 'suspensao'
  | 'eletrica'
  | 'motor'
  | 'revisao'
  | 'outros'

export type MaintenanceRecord = {
  id: Id
  vehicleId: Id
  dateKey: string
  odometerKm?: number
  type: MaintenanceType
  description: string
  workshopName?: string
  amountCents?: number
  nextDueDateKey?: string
  nextDueOdometerKm?: number
  /** §19 — quando ha valor, a despesa vinculada e quem guarda o dinheiro */
  expenseId?: Id | null
} & Audit

/** §59 — filtro de periodo padrao de todas as telas */
export type PeriodFilter = {
  startDateKey: string
  endDateKey: string
  vehicleId?: Id
  driverId?: Id
}
