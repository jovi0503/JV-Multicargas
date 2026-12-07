import { useEffect, useState } from 'react'
import { ArrowRight, CircleAlert, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader } from '@/components/ui/Card'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { Field, inputClass } from '@/components/ui/form'
import { cn } from '@/lib/cn'
import { formatCurrency, formatDateKey, formatKm, formatPercent } from '@/lib/format'
import {
  calculateFreight,
  minimumFreightForMargin,
} from '@/services/financial/freightCalculations'
import { useFreightDefaults } from './useFreightDefaults'

const liters = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

type Form = {
  origin: string
  destination: string
  distanceKm: string
  kmPerLiter: string
  freightAmountCents?: number
  dieselPricePerLiterCents?: number
  tollCents?: number
  driverCents?: number
  mealsCents?: number
  parkingCents?: number
  lodgingCents?: number
  otherCents?: number
}

const EMPTY: Form = {
  origin: '',
  destination: '',
  distanceKm: '',
  kmPerLiter: '',
}

export function FreightCalculatorPage() {
  const defaults = useFreightDefaults()
  const [vehicleId, setVehicleId] = useState('')
  const [form, setForm] = useState<Form>(EMPTY)
  const [targetMargin, setTargetMargin] = useState('20')

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  // Preenche consumo e preço com o histórico assim que ele chega, sem
  // sobrescrever o que a pessoa já tiver digitado.
  useEffect(() => {
    if (defaults.loading) return
    setForm((prev) => ({
      ...prev,
      kmPerLiter:
        prev.kmPerLiter ||
        (defaults.fleetKmPerLiter ? defaults.fleetKmPerLiter.toFixed(2) : ''),
      dieselPricePerLiterCents:
        prev.dieselPricePerLiterCents ?? defaults.lastDieselPriceCents ?? undefined,
    }))
  }, [defaults.loading, defaults.fleetKmPerLiter, defaults.lastDieselPriceCents])

  function applyVehicle(id: string) {
    setVehicleId(id)
    const measured = id ? defaults.efficiency.get(id) : undefined
    const value = id ? measured?.kmPerLiter : defaults.fleetKmPerLiter
    if (value) set('kmPerLiter', value.toFixed(2))
  }

  const input = {
    distanceKm: Number(form.distanceKm) || 0,
    freightAmountCents: form.freightAmountCents ?? 0,
    kmPerLiter: Number(form.kmPerLiter) || 0,
    dieselPricePerLiterCents: form.dieselPricePerLiterCents ?? 0,
    tollCents: form.tollCents ?? 0,
    driverCents: form.driverCents ?? 0,
    mealsCents: form.mealsCents ?? 0,
    parkingCents: form.parkingCents ?? 0,
    lodgingCents: form.lodgingCents ?? 0,
    otherCents: form.otherCents ?? 0,
  }

  // Sem useMemo: `input` e um objeto novo a cada render, entao o memo nunca
  // acertaria a comparacao — e a conta sao doze operacoes aritmeticas.
  const result = calculateFreight(input)

  const minimum = minimumFreightForMargin(result.totalCostCents, Number(targetMargin) || 0)
  const negative = result.profitCents < 0
  const hasInput = input.distanceKm > 0 || input.freightAmountCents > 0
  const missingConsumption = input.distanceKm > 0 && result.liters === null

  const selectedVehicle = defaults.efficiency.get(vehicleId)

  return (
    <>
      <PageHeader
        title="Calculadora de frete"
        subtitle="Descubra se a viagem vale a pena antes de aceitar"
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {/* —— Entradas —— */}
        <div className="space-y-4">
          <Card>
            <CardHeader title="A viagem" />
            <div className="space-y-4 px-5 pt-4 pb-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Origem">
                  <input
                    value={form.origin}
                    onChange={(e) => set('origin', e.target.value)}
                    className={inputClass}
                    placeholder="Salvador, BA"
                  />
                </Field>
                <Field label="Destino">
                  <input
                    value={form.destination}
                    onChange={(e) => set('destination', e.target.value)}
                    className={inputClass}
                    placeholder="Barreiras, BA"
                  />
                </Field>
                <Field label="Distância total (km)" hint="Ida e volta, se for o caso.">
                  <input
                    value={form.distanceKm}
                    onChange={(e) => set('distanceKm', e.target.value)}
                    type="number"
                    inputMode="numeric"
                    className={inputClass}
                    placeholder="800"
                  />
                </Field>
                <Field label="Valor do frete oferecido">
                  <MoneyInput
                    value={form.freightAmountCents}
                    onChange={(v) => set('freightAmountCents', v)}
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Diesel"
              subtitle="Puxado dos seus abastecimentos, editável para simular"
            />
            <div className="space-y-4 px-5 pt-4 pb-5">
              <Field
                label="Basear o consumo em"
                hint={
                  selectedVehicle?.kmPerLiter
                    ? `Medido em ${selectedVehicle.measurements} trecho(s) de tanque cheio.`
                    : 'Média da frota nos últimos 6 meses.'
                }
              >
                <select
                  value={vehicleId}
                  onChange={(e) => applyVehicle(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Média da frota</option>
                  {defaults.vehicles.map((vehicle) => {
                    const measured = defaults.efficiency.get(vehicle.id)
                    return (
                      <option key={vehicle.id} value={vehicle.id}>
                        {vehicle.name}
                        {measured?.kmPerLiter
                          ? ` — ${measured.kmPerLiter.toFixed(2)} km/L`
                          : ' — sem medição'}
                      </option>
                    )
                  })}
                </select>
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  label="Consumo (km/L)"
                  hint={
                    missingConsumption
                      ? undefined
                      : 'Um consumo otimista esconde diesel no resultado.'
                  }
                  error={missingConsumption ? 'Informe o consumo, senão o diesel fica de fora.' : undefined}
                >
                  <input
                    value={form.kmPerLiter}
                    onChange={(e) => set('kmPerLiter', e.target.value)}
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    className={inputClass}
                    placeholder="2,50"
                  />
                </Field>

                <Field
                  label="Preço do diesel (por litro)"
                  hint={
                    defaults.lastDieselDateKey
                      ? `Último abastecimento em ${formatDateKey(defaults.lastDieselDateKey)}.`
                      : undefined
                  }
                >
                  <MoneyInput
                    value={form.dieselPricePerLiterCents}
                    onChange={(v) => set('dieselPricePerLiterCents', v)}
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Demais custos" subtitle="Da viagem inteira, não por dia" />
            <div className="grid grid-cols-1 gap-4 px-5 pt-4 pb-5 sm:grid-cols-2">
              <Field label="Pedágio">
                <MoneyInput
                  value={form.tollCents}
                  onChange={(v) => set('tollCents', v)}
                  className={inputClass}
                />
              </Field>
              <Field label="Motorista">
                <MoneyInput
                  value={form.driverCents}
                  onChange={(v) => set('driverCents', v)}
                  className={inputClass}
                />
              </Field>
              <Field label="Alimentação">
                <MoneyInput
                  value={form.mealsCents}
                  onChange={(v) => set('mealsCents', v)}
                  className={inputClass}
                />
              </Field>
              <Field label="Estacionamento">
                <MoneyInput
                  value={form.parkingCents}
                  onChange={(v) => set('parkingCents', v)}
                  className={inputClass}
                />
              </Field>
              <Field label="Hospedagem">
                <MoneyInput
                  value={form.lodgingCents}
                  onChange={(v) => set('lodgingCents', v)}
                  className={inputClass}
                />
              </Field>
              <Field label="Outros">
                <MoneyInput
                  value={form.otherCents}
                  onChange={(v) => set('otherCents', v)}
                  className={inputClass}
                />
              </Field>
            </div>
          </Card>

          <button
            type="button"
            onClick={() => {
              setForm(EMPTY)
              setVehicleId('')
            }}
            className="text-sm font-medium text-muted hover:text-ink"
          >
            Limpar tudo
          </button>
        </div>

        {/* —— Resultado —— */}
        <div className="space-y-4 lg:sticky lg:top-20">
          <div
            className={cn(
              'rounded-2xl border p-6',
              negative
                ? 'border-danger bg-red-50'
                : 'border-navy bg-navy shadow-[0_8px_24px_rgba(7,43,83,0.18)]'
            )}
          >
            <p
              className={cn(
                'font-mono text-[11px] font-bold tracking-wider uppercase',
                negative ? 'text-danger' : 'text-white/60'
              )}
            >
              {negative ? 'Prejuízo estimado' : 'Lucro estimado'}
            </p>
            <p
              className={cn(
                'tabular mt-1 text-[34px] leading-none font-bold',
                negative ? 'text-danger' : 'text-white'
              )}
            >
              {hasInput ? formatCurrency(result.profitCents) : '—'}
            </p>

            {(form.origin || form.destination) && (
              <p
                className={cn(
                  'mt-2 flex items-center gap-1.5 text-sm',
                  negative ? 'text-danger/80' : 'text-white/60'
                )}
              >
                {form.origin || '—'}
                <ArrowRight className="size-3.5" />
                {form.destination || '—'}
              </p>
            )}

            <div
              className={cn(
                'mt-4 grid grid-cols-2 gap-4 border-t pt-4',
                negative ? 'border-danger/20' : 'border-white/10'
              )}
            >
              <Mini
                dark={!negative}
                label="Margem"
                value={hasInput ? formatPercent(result.marginPct) : '—'}
              />
              <Mini
                dark={!negative}
                label="Lucro / km"
                value={hasInput ? formatCurrency(result.profitPerKmCents) : '—'}
              />
            </div>
          </div>

          {negative && hasInput && (
            <p className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">
              <CircleAlert className="mt-0.5 size-4 shrink-0" />
              O frete oferecido não cobre o custo. Recusar ou renegociar para pelo
              menos {formatCurrency(result.breakEvenCents)}.
            </p>
          )}

          <Card>
            <CardHeader title="Onde o frete vai" />
            <ul className="divide-y divide-line px-5 pt-2 pb-4 text-sm">
              <Row
                label="Diesel"
                hint={
                  result.liters === null
                    ? 'sem consumo informado'
                    : `${liters.format(result.liters)} L`
                }
                value={formatCurrency(result.dieselCents)}
              />
              <Row label="Pedágio" value={formatCurrency(input.tollCents)} />
              <Row label="Motorista" value={formatCurrency(input.driverCents)} />
              <Row label="Alimentação" value={formatCurrency(input.mealsCents)} />
              <Row label="Estacionamento" value={formatCurrency(input.parkingCents)} />
              <Row label="Hospedagem" value={formatCurrency(input.lodgingCents)} />
              <Row label="Outros" value={formatCurrency(input.otherCents)} />
              <Row label="Custo total" value={formatCurrency(result.totalCostCents)} strong />
              <Row
                label="Custo por km"
                value={formatCurrency(result.costPerKmCents)}
                hint={formatKm(input.distanceKm)}
              />
            </ul>
          </Card>

          {/* "quanto preciso cobrar?" — a única tela que responde isto */}
          <Card>
            <CardHeader
              title="Quanto cobrar"
              subtitle="Frete mínimo para fechar na margem que você quer"
              action={<Sparkles className="size-4 text-primary" />}
            />
            <div className="space-y-4 px-5 pt-4 pb-5">
              <Field label="Margem desejada (%)">
                <input
                  value={targetMargin}
                  onChange={(e) => setTargetMargin(e.target.value)}
                  type="number"
                  inputMode="numeric"
                  className={inputClass}
                />
              </Field>

              <div className="rounded-xl bg-background px-4 py-3">
                <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
                  Cobrar pelo menos
                </p>
                <p className="tabular mt-1 text-2xl font-bold text-ink">
                  {minimum === null ? '—' : formatCurrency(minimum)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {minimum === null
                    ? 'Margem de 100% ou mais não tem preço possível — o custo nunca vale zero por cento do frete.'
                    : `Ponto de equilíbrio: ${formatCurrency(result.breakEvenCents)}. Abaixo disso a viagem dá prejuízo.`}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

function Mini({ label, value, dark }: { label: string; value: string; dark: boolean }) {
  return (
    <div>
      <p
        className={cn(
          'font-mono text-[10px] font-bold tracking-wider uppercase',
          dark ? 'text-white/50' : 'text-danger/70'
        )}
      >
        {label}
      </p>
      <p
        className={cn('tabular mt-0.5 text-lg font-bold', dark ? 'text-white' : 'text-danger')}
      >
        {value}
      </p>
    </div>
  )
}

function Row({
  label,
  value,
  hint,
  strong = false,
}: {
  label: string
  value: string
  hint?: string
  strong?: boolean
}) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-2">
      <span className={cn(strong ? 'font-semibold text-ink' : 'text-muted')}>
        {label}
        {hint && <span className="ml-1.5 text-xs text-muted">· {hint}</span>}
      </span>
      <span className={cn('tabular', strong ? 'font-bold text-ink' : 'text-ink')}>{value}</span>
    </li>
  )
}
