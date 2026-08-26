import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, ChevronsUpDown, Search } from 'lucide-react'
import { Card } from './Card'
import { ErrorState, Skeleton } from './states'
import { cn } from '@/lib/cn'

export type Column<T> = {
  key: string
  header: string
  render: (row: T) => ReactNode
  /** Sem isto a coluna nao ordena. Numeros ordenam como numeros. */
  sortValue?: (row: T) => string | number | null | undefined
  align?: 'left' | 'right'
  /**
   * Some quando a TABELA fica mais estreita que este numero de pixels (§57).
   *
   * E largura de container, nao de janela: a sidebar come 260px, entao uma
   * janela de 1600px deixa so ~1280px para a tabela. Usar breakpoint de tela
   * aqui mantinha colunas visiveis que nao cabiam, e a ultima ficava cortada.
   */
  hideBelow?: 700 | 900 | 1100 | 1300
}

type SortState = { key: string; direction: 'asc' | 'desc' } | null

/**
 * Tabela do §57: busca, filtros, ordenacao, paginacao, acoes, vazio e loading.
 *
 * Tudo client-side de proposito. As consultas ja chegam limitadas pelo periodo
 * (§47), entao o volume e pequeno; fazer no servidor exigiria um indice
 * composto do Firestore para cada combinacao de filtro + ordem.
 */
export function DataTable<T>({
  rows,
  columns,
  getRowId,
  title,
  headerAction,
  loading = false,
  error = false,
  onRetry,
  empty,
  search,
  toolbar,
  pageSize = 10,
  rowActions,
}: {
  rows: T[]
  columns: Column<T>[]
  getRowId: (row: T) => string
  title?: string
  headerAction?: ReactNode
  loading?: boolean
  error?: boolean
  onRetry?: () => void
  empty: ReactNode
  search?: { placeholder: string; getText: (row: T) => string }
  toolbar?: ReactNode
  pageSize?: number
  rowActions?: (row: T) => ReactNode
}) {
  const [term, setTerm] = useState('')
  const [sort, setSort] = useState<SortState>(null)
  const [page, setPage] = useState(0)

  const visible = useMemo(() => {
    let result = rows

    if (search && term.trim()) {
      const needle = term.trim().toLowerCase()
      result = result.filter((row) => search.getText(row).toLowerCase().includes(needle))
    }

    if (sort) {
      const column = columns.find((c) => c.key === sort.key)
      if (column?.sortValue) {
        const factor = sort.direction === 'asc' ? 1 : -1
        result = [...result].sort((a, b) => {
          const av = column.sortValue!(a)
          const bv = column.sortValue!(b)
          // Vazio sempre no fim, independente da direcao.
          if (av === bv) return 0
          if (av === null || av === undefined) return 1
          if (bv === null || bv === undefined) return -1
          if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * factor
          return String(av).localeCompare(String(bv), 'pt-BR') * factor
        })
      }
    }

    return result
  }, [rows, term, sort, columns, search])

  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize))
  const current = Math.min(page, pageCount - 1)
  const pageRows = visible.slice(current * pageSize, current * pageSize + pageSize)

  function toggleSort(key: string) {
    setPage(0)
    setSort((prev) =>
      prev?.key === key
        ? prev.direction === 'asc'
          ? { key, direction: 'desc' }
          : null
        : { key, direction: 'asc' }
    )
  }

  // Classes literais: o Tailwind so gera o que consegue ler no fonte.
  const hideClass = (hideBelow?: 700 | 900 | 1100 | 1300) =>
    hideBelow === 700
      ? 'hidden @min-[700px]:table-cell'
      : hideBelow === 900
        ? 'hidden @min-[900px]:table-cell'
        : hideBelow === 1100
          ? 'hidden @min-[1100px]:table-cell'
          : hideBelow === 1300
            ? 'hidden @min-[1300px]:table-cell'
            : ''

  return (
    <Card>
      {(title || headerAction || search || toolbar) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          {title && <h3 className="text-lg font-bold text-ink">{title}</h3>}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {toolbar}
            {search && (
              // Largura fixa cortava o texto digitado no celular; agora ocupa a
              // linha inteira ate haver espaco para os 224px.
              <label className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={term}
                  onChange={(e) => {
                    setTerm(e.target.value)
                    setPage(0)
                  }}
                  placeholder={search.placeholder}
                  className="w-full rounded-lg border border-line bg-background py-1.5 pr-3 pl-9 text-sm outline-none placeholder:text-muted focus:border-blue focus:bg-surface"
                />
              </label>
            )}
            {headerAction}
          </div>
        </div>
      )}

      {error ? (
        <div className="border-t border-line">
          <ErrorState onRetry={onRetry} />
        </div>
      ) : loading ? (
        <div className="space-y-3 border-t border-line px-5 py-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="border-t border-line">
          {term.trim() ? (
            <p className="px-5 py-12 text-center text-sm text-muted">
              Nada encontrado para “{term}”.
            </p>
          ) : (
            empty
          )}
        </div>
      ) : (
        <>
          <div className="@container overflow-x-auto border-t border-line">
            <table className="w-full min-w-[720px] border-collapse">
              <thead className="bg-background/60">
                <tr>
                  {columns.map((column) => {
                    const active = sort?.key === column.key
                    const Icon = !active
                      ? ChevronsUpDown
                      : sort.direction === 'asc'
                        ? ChevronUp
                        : ChevronDown
                    return (
                      <th
                        key={column.key}
                        className={cn(
                          'px-4 py-2.5 font-mono text-[11px] font-bold tracking-wider text-muted uppercase',
                          column.align === 'right' ? 'text-right' : 'text-left',
                          hideClass(column.hideBelow)
                        )}
                      >
                        {column.sortValue ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(column.key)}
                            className={cn(
                              'inline-flex items-center gap-1 hover:text-ink',
                              active && 'text-ink'
                            )}
                          >
                            {column.header}
                            <Icon className="size-3" />
                          </button>
                        ) : (
                          column.header
                        )}
                      </th>
                    )
                  })}
                  {rowActions && (
                    <th className="py-2.5 pr-4 pl-2 text-right font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
                      Ações
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr
                    key={getRowId(row)}
                    className="border-t border-line hover:bg-background/50"
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={cn(
                          'px-4 py-3 text-sm text-ink',
                          column.align === 'right' && 'tabular text-right',
                          hideClass(column.hideBelow)
                        )}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                    {rowActions && (
                      <td className="py-3 pr-4 pl-2 text-right">
                        <div className="flex justify-end gap-1">{rowActions(row)}</div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {visible.length > pageSize && (
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
              <p className="tabular text-sm text-muted">
                {current * pageSize + 1}–{Math.min((current + 1) * pageSize, visible.length)} de{' '}
                {visible.length}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage(current - 1)}
                  disabled={current === 0}
                  className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-background disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setPage(current + 1)}
                  disabled={current >= pageCount - 1}
                  className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-background disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  )
}
