/**
 * Screenshot de uma tela do app, para conferir layout sem depender de alguem
 * abrir o navegador e olhar.
 *
 *   npm run dev
 *   ROUTE=/veiculos node --env-file=.env scripts/shot.mjs "" saida.png "Novo veículo"
 *
 * O ultimo argumento e opcional: texto de um botao para clicar antes da foto —
 * e como se fotografa um modal.
 *
 * Usa puppeteer-core apontando para o Chrome ja instalado, entao nao baixa
 * navegador nenhum.
 */
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const [argRoute, output = 'shot.png', clickText] = process.argv.slice(2)

// A rota vem por ROUTE=, nao por argumento: o Git Bash converte argumento
// iniciado por "/" em caminho do Windows ("/veiculos" vira
// "C:/Program Files/Git/veiculos"), e qualquer normalizacao esperta quebra
// rota aninhada como /configuracoes/categorias.
const raw = process.env.ROUTE ?? argRoute ?? 'painel'
const route = raw.startsWith('/') ? raw : `/${raw}`

const CHROME =
  process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.APP_URL ?? 'http://localhost:5173'

// Largura da janela, para conferir o layout estreito sem editar o script.
const W = Number(process.env.SHOT_WIDTH ?? 1600)
const H = Number(process.env.SHOT_HEIGHT ?? 1000)

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: [`--window-size=${W},${H}`],
})

try {
  const page = await browser.newPage()
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 })

  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle2' })

  /*
   * O formulario nao vem mais preenchido — a credencial saiu do bundle (§104),
   * entao o script digita. SHOT_EMAIL/SHOT_PASSWORD apontam para outra conta,
   * que e como se fotografa a tela do segundo socio.
   */
  if (page.url().includes('/login')) {
    const email = process.env.SHOT_EMAIL ?? process.env.VITE_APP_LOGIN_EMAIL
    const password = process.env.SHOT_PASSWORD ?? process.env.VITE_APP_LOGIN_PASSWORD
    if (!email || !password) {
      throw new Error('Defina SHOT_EMAIL/SHOT_PASSWORD (ou VITE_APP_LOGIN_*) no .env')
    }
    await page.type('input[type="email"]', email)
    await page.type('input[type="password"]', password)
    await page.click('button[type="submit"]')
    await page
      .waitForFunction((r) => location.pathname === r, { timeout: 15000 }, '/painel')
      .catch(() => {})
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle2' })
  }

  // O Firestore mantem conexao aberta, entao networkidle2 dispara antes dos
  // dados chegarem — sem esta espera a foto sai no esqueleto de loading.
  await new Promise((r) => setTimeout(r, 2000))

  if (clickText) {
    const clicked = await page.evaluate((text) => {
      const target = [...document.querySelectorAll('button, a')].find((el) =>
        el.textContent?.trim().includes(text)
      )
      if (!target) return false
      target.click()
      return true
    }, clickText)
    if (!clicked) throw new Error(`Nao achei elemento com o texto "${clickText}"`)
    await new Promise((r) => setTimeout(r, 400))
  }

  const path = resolve(output)
  mkdirSync(dirname(path), { recursive: true })
  await page.screenshot({ path })

  console.log(`${path}  (${route}${clickText ? ` -> "${clickText}"` : ''})`)
  if (errors.length) {
    console.log('\nErros no console:')
    for (const error of [...new Set(errors)]) console.log('  ' + error)
  }
} finally {
  await browser.close()
}
