import { useMemo } from 'react'
import { periodOptions } from '@/lib/period'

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

  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={selectClass}
      aria-label="Período"
    >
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
  )
}
