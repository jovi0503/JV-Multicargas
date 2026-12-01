import { describe, expect, it } from 'vitest'
import { buildStatementHtml, escapeHtml, type StatementInput } from './driverStatement'

const base: StatementInput = {
  company: 'BS Multicargas',
  driverName: 'MARCOS SANTANA',
  periodLabel: 'Este mês',
  startDateKey: '2026-08-01',
  endDateKey: '2026-08-31',
  lines: [
    { label: 'SERRINHA', dateKey: '2026-08-25', distanceKm: 140, costCents: 30_000 },
    { label: 'ITABERABA', dateKey: '2026-08-23', distanceKm: 320, costCents: 30_000 },
  ],
  totalCents: 60_000,
  looseCents: 0,
  distanceKm: 460,
  issuedAtKey: '2026-08-26',
}

describe('escapeHtml', () => {
  it('escapa o que quebraria o documento', () => {
    expect(escapeHtml('BS & Sertão')).toBe('BS &amp; Sertão')
    expect(escapeHtml('a < b > c')).toBe('a &lt; b &gt; c')
    expect(escapeHtml('diz "oi"')).toBe('diz &quot;oi&quot;')
  })

  it('deixa acento em paz', () => {
    expect(escapeHtml('MANUTENÇÃO')).toBe('MANUTENÇÃO')
  })
})

describe('buildStatementHtml', () => {
  it('traz motorista, empresa e período', () => {
    const html = buildStatementHtml(base)
    expect(html).toContain('MARCOS SANTANA')
    expect(html).toContain('BS Multicargas')
    expect(html).toContain('01/08/2026')
    expect(html).toContain('31/08/2026')
  })

  it('lista cada viagem com data e valor', () => {
    const html = buildStatementHtml(base)
    expect(html).toContain('SERRINHA')
    expect(html).toContain('25/08/2026')
    expect(html).toContain('140 km')
    expect(html).toContain('R$&nbsp;300,00'.replace('&nbsp;', ' '))
  })

  it('mostra o total e a contagem', () => {
    const html = buildStatementHtml(base)
    expect(html).toContain('2 viagens')
    expect(html).toContain('460 km')
  })

  it('uma viagem só não fica "1 viagens"', () => {
    const html = buildStatementHtml({ ...base, lines: [base.lines[0]], totalCents: 30_000 })
    expect(html).toContain('1 viagem')
    expect(html).not.toContain('1 viagens')
  })

  it('folga aparece na lista mas não conta como viagem', () => {
    const html = buildStatementHtml({
      ...base,
      lines: [...base.lines, { label: 'Folga', dateKey: '2026-08-24', costCents: 0, dayOff: true }],
    })
    expect(html).toContain('2 viagens · 1 folga')
    expect(html).not.toContain('3 viagens')
    expect(html).toContain('24/08/2026')
  })

  it('viagem sem custo sai como traço, não R$ 0,00', () => {
    // R$ 0,00 pareceria conta feita; o traço diz que não houve lançamento.
    const html = buildStatementHtml({
      ...base,
      lines: [{ label: 'ITABERABA', dateKey: '2026-08-16', distanceKm: 320, costCents: 0 }],
    })
    expect(html).toContain('—')
    expect(html).not.toContain('R$ 0,00')
  })

  it('avisa quando há valor sem viagem vinculada', () => {
    const html = buildStatementHtml({ ...base, looseCents: 30_000, totalCents: 90_000 })
    expect(html).toContain('sem viagem vinculada')
  })

  it('sem valor solto, não inventa a nota', () => {
    expect(buildStatementHtml(base)).not.toContain('sem viagem vinculada')
  })

  it('escapa nome de rota digitado pelo usuário', () => {
    const html = buildStatementHtml({
      ...base,
      lines: [{ label: 'FSA <> SERRINHA & volta', dateKey: '2026-08-25', costCents: 100 }],
    })
    expect(html).toContain('FSA &lt;&gt; SERRINHA &amp; volta')
    expect(html).not.toContain('FSA <> SERRINHA')
  })

  it('CPF só aparece quando existe', () => {
    expect(buildStatementHtml(base)).not.toContain('CPF')
    expect(buildStatementHtml({ ...base, driverDocument: '123.456.789-01' })).toContain(
      '123.456.789-01'
    )
  })

  it('é um documento HTML completo', () => {
    const html = buildStatementHtml(base)
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).toContain('<meta charset="utf-8">')
    expect(html.trimEnd().endsWith('</html>')).toBe(true)
  })
})

describe('documento não herda o modo escuro do sistema', () => {
  it('declara color-scheme light e fundo branco', () => {
    // Sem isto o texto #111827 cai sobre fundo preto e imprime ilegível.
    const html = buildStatementHtml(base)
    expect(html).toContain('color-scheme: light')
    expect(html).toContain('background: #FFFFFF')
  })

  it('pede para o navegador não descartar a cor ao imprimir', () => {
    expect(buildStatementHtml(base)).toContain('print-color-adjust: exact')
  })
})
