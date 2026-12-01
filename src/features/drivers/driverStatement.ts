/**
 * Demonstrativo de viagens do motorista, para virar PDF.
 *
 * Monta um documento HTML autocontido e manda o navegador imprimir — o
 * "Salvar como PDF" do proprio diálogo faz o arquivo. Uma biblioteca de PDF
 * resolveria com um clique a menos e custaria ~110 KB comprimidos no bundle
 * para uma tela só; nao compensa.
 *
 * Janela nova em vez de CSS de impressao na pagina: o <dialog> do modal vive
 * na top layer do navegador, que se comporta de forma imprevisivel ao imprimir.
 * Documento separado tambem garante que nenhum estilo da aplicacao vaze.
 */
import { formatCurrency, formatDateKey, formatKm } from '@/lib/format'

export type StatementLine = {
  label: string
  dateKey: string
  distanceKm?: number
  costCents: number
  /** Folga aparece na lista, mas nao entra na contagem de viagens. */
  dayOff?: boolean
}

export type StatementInput = {
  company: string
  driverName: string
  driverDocument?: string
  periodLabel: string
  startDateKey: string
  endDateKey: string
  lines: StatementLine[]
  totalCents: number
  /** Lancado para o motorista sem viagem vinculada. */
  looseCents: number
  distanceKm: number
  issuedAtKey: string
}

/**
 * Nome de motorista e de rota sao digitados pelo usuario e entram no HTML.
 * Sem escapar, um "&" ja quebra o documento e um "<" apaga o resto da linha.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** "21 viagens · 9 folgas" — o mesmo texto na tela e no PDF. */
export function countLabel(lines: Pick<StatementLine, 'dayOff'>[]): string {
  const dayOffs = lines.filter((line) => line.dayOff).length
  const trips = lines.length - dayOffs
  const label = `${trips} ${trips === 1 ? 'viagem' : 'viagens'}`
  return dayOffs ? `${label} · ${dayOffs} ${dayOffs === 1 ? 'folga' : 'folgas'}` : label
}

export function buildStatementHtml(input: StatementInput): string {
  const rows = input.lines
    .map(
      (line) => `
      <tr>
        <td>${escapeHtml(line.label)}</td>
        <td class="num">${formatDateKey(line.dateKey)}</td>
        <td class="num">${line.distanceKm ? formatKm(line.distanceKm) : '—'}</td>
        <td class="num money">${line.costCents > 0 ? formatCurrency(line.costCents) : '—'}</td>
      </tr>`
    )
    .join('')

  const loose =
    input.looseCents > 0
      ? `<p class="note">Inclui ${formatCurrency(input.looseCents)} lançados no período
         sem viagem vinculada (adiantamento ou acerto), que não aparecem na lista.</p>`
      : ''

  const document = escapeHtml(input.driverDocument ?? '')

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Demonstrativo — ${escapeHtml(input.driverName)}</title>
<style>
  @page { size: A4; margin: 18mm; }
  * { box-sizing: border-box; }

  /*
   * Documento sempre claro, explicitamente.
   *
   * Sem isto ele herda o modo escuro do sistema: o texto continua #111827 e o
   * fundo vira preto, o que imprime ilegivel. O color-scheme impede o
   * navegador de inverter, e o fundo branco garante o papel.
   *
   * Sem crase neste bloco: ele vive dentro de um template literal, e a crase
   * fecharia a string no meio do CSS.
   */
  :root { color-scheme: light; }
  html { background: #FFFFFF; }
  body {
    margin: 0;
    background: #FFFFFF;
    font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #111827;
    font-size: 12px;
    line-height: 1.5;
    /* Sem isto o navegador descarta cor de fundo ao imprimir. */
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  header { border-bottom: 2px solid #03152B; padding-bottom: 10px; margin-bottom: 18px; }
  .company { font-size: 17px; font-weight: 700; color: #03152B; letter-spacing: -0.2px; }
  .doc-title { font-size: 11px; text-transform: uppercase; letter-spacing: 1.4px; color: #6B7280; margin-top: 2px; }

  .meta { display: flex; flex-wrap: wrap; gap: 6px 34px; margin-bottom: 18px; }
  .meta div { font-size: 12px; }
  .meta span { color: #6B7280; }
  .meta b { font-weight: 600; }

  table { width: 100%; border-collapse: collapse; }
  th {
    text-align: left; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.7px;
    color: #6B7280; border-bottom: 1px solid #D9DEE7; padding: 0 8px 6px;
  }
  th.num, td.num { text-align: right; }
  td { padding: 7px 8px; border-bottom: 1px solid #EDF0F4; }
  td.money { font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
  /* Cabecalho repete quando a lista passa de uma pagina. */
  thead { display: table-header-group; }
  tr { break-inside: avoid; }

  .total {
    display: flex; justify-content: space-between; align-items: baseline;
    border-top: 2px solid #03152B; margin-top: 4px; padding-top: 10px;
  }
  .total .summary { font-size: 11px; color: #6B7280; }
  .total .value { font-size: 19px; font-weight: 700; font-variant-numeric: tabular-nums; }

  .note { font-size: 10.5px; color: #6B7280; margin-top: 10px; }

  .sign { display: flex; gap: 44px; margin-top: 48px; break-inside: avoid; }
  .sign div { flex: 1; border-top: 1px solid #111827; padding-top: 5px; font-size: 10.5px; color: #6B7280; text-align: center; }

  footer { margin-top: 26px; font-size: 9.5px; color: #9AA4B2; text-align: center; }
</style>
</head>
<body>
  <header>
    <div class="company">${escapeHtml(input.company)}</div>
    <div class="doc-title">Demonstrativo de viagens</div>
  </header>

  <div class="meta">
    <div><span>Motorista</span><br><b>${escapeHtml(input.driverName)}</b></div>
    ${document ? `<div><span>CPF</span><br><b>${document}</b></div>` : ''}
    <div><span>Período</span><br><b>${formatDateKey(input.startDateKey)} a ${formatDateKey(input.endDateKey)}</b></div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Rota</th>
        <th class="num">Data</th>
        <th class="num">KM</th>
        <th class="num">Valor</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="total">
    <div class="summary">
      ${countLabel(input.lines)}
      · ${formatKm(input.distanceKm)}
    </div>
    <div class="value">${formatCurrency(input.totalCents)}</div>
  </div>

  ${loose}

  <div class="sign">
    <div>${escapeHtml(input.company)}</div>
    <div>${escapeHtml(input.driverName)}</div>
  </div>

  <footer>Emitido em ${formatDateKey(input.issuedAtKey)} · ${escapeHtml(input.periodLabel)}</footer>
</body>
</html>`
}

/**
 * Abre o documento e dispara a impressao.
 *
 * `false` quando o bloqueador de pop-up barrou — a tela precisa avisar, senao
 * o clique parece nao ter feito nada.
 */
export function printStatement(html: string): boolean {
  const win = window.open('', '_blank', 'width=900,height=1000')
  if (!win) return false

  win.document.write(html)
  win.document.close()
  win.focus()

  // O print precisa esperar o layout; sem isso, Safari imprime pagina em branco.
  win.onload = () => win.print()
  setTimeout(() => win.print(), 400)

  return true
}
