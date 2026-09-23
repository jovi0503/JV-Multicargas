import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarRange } from 'lucide-react'
import { resolvePeriod, periodOptions } from '@/lib/period'
import { Field, inputClass } from './form'

export const selectClass =
  'rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink outline-none focus:border-blue'

/** §59 — o mesmo seletor de período em todas as telas que filtram por data. */
export function PeriodSelect({
  value,
  onChange,
}: {
  value: string
  onChange: (id: string) => void
}) {
  const options = useMemo(() => periodOptions(), [])
  const [open, setOpen] = useState(false)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)

  const isCustom = value.startsWith('custom:')

  /*
   * Popover em div comum, nao <dialog>. Este seletor as vezes abre dentro de
   * OUTRO <dialog> ja modal (ex.: o modal de viagens do motorista) — e o
   * evento "close", que nao existe nativamente para bubbling, o React
   * propaga pela arvore de COMPONENTES (nao a do DOM) para simular bubbling.
   * Um <dialog> aninhado herdaria esse "close" e fecharia o modal de fora
   * junto. Div comum nao tem esse problema.
   */
  useEffect(() => {
    if (!open) return
    function onPointerDown(event: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  function togglePicker() {
    if (open) {
      setOpen(false)
      return
    }
    if (isCustom) {
      const [, a, b] = value.split(':')
      setStart(a)
      setEnd(b)
    } else {
      setStart('')
      setEnd('')
    }
    setOpen(true)
  }

  function apply() {
    if (!start || !end) return
    onChange(`custom:${start}:${end}`)
    setOpen(false)
  }

  return (
    <div ref={boxRef} className="relative flex items-center gap-2">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={selectClass}
        aria-label="Período"
      >
        {/* Sem esta opcao o <select> cairia no primeiro item da lista assim
            que um intervalo personalizado fosse aplicado. */}
        {isCustom && <option value={value}>{resolvePeriod(value).label}</option>}
        <optgroup label="Atalhos">
          {options.presets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </optgroup>
        <optgroup label="Meses">
          {options.months.map((month) => (
            <option key={month.id} value={month.id}>
              {month.label}
            </option>
          ))}
        </optgroup>
      </select>

      <button
        type="button"
        onClick={togglePicker}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-background"
      >
        <CalendarRange className="size-4" />
        Escolher período
      </button>

      {open && (
        <div className="absolute top-full right-0 z-30 mt-2 w-72 rounded-xl border border-line bg-surface p-4 shadow-lg">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Início">
              <input
                type="date"
                value={start}
                max={end || undefined}
                onChange={(e) => setStart(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Fim">
              <input
                type="date"
                value={end}
                min={start || undefined}
                onChange={(e) => setEnd(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-background"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={apply}
              disabled={!start || !end}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
