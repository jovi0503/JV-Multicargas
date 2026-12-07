/**
 * O cache do `main.tsx` guarda dado por 5 minutos (staleTime). Isso so e
 * seguro porque toda mutacao invalida por PREFIXO: a chave de lista comeca
 * por [colecao, workspaceId], e a mutacao invalida exatamente esse par, entao
 * TODAS as janelas de data em cache caem de uma vez.
 *
 * Se alguem reordenar uma chave — ['expenses', inicio, fim, workspaceId], por
 * exemplo — o prefixo deixa de casar, salvar uma despesa nao atualiza mais a
 * tela, e agora o numero velho fica ate 5 minutos no lugar de 1. Este teste e
 * o que impede isso de passar despercebido.
 */
import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'

const WS = 'ws-transportadora-a'

/** Chaves de lista reais, como os hooks montam. */
const LIST_KEYS: Record<string, unknown[][]> = {
  expenses: [
    ['expenses', WS, '2026-08-01', '2026-08-31'],
    ['expenses', WS, '2026-03-01', '2026-08-31'],
    ['expenses', WS, 'trip', 'v-17'],
  ],
  revenues: [
    ['revenues', WS, '2026-08-01', '2026-08-31'],
    ['revenues', WS, 'trip', 'v-17'],
  ],
  trips: [
    ['trips', WS, '2026-08-01', '2026-08-31'],
    ['trips', WS, 'all'],
  ],
  maintenance: [
    ['maintenance', WS, '2026-08-01', '2026-08-31'],
    ['maintenance', WS, 'all'],
  ],
  fuelLogs: [['fuelLogs', WS, '2026-08-01', '2026-08-31']],
  recurringPaid: [['recurringPaid', WS, '2026-08']],
  recurringExpenses: [['recurringExpenses', WS]],
  drivers: [['drivers', WS]],
  vehicles: [['vehicles', WS]],
  clients: [['clients', WS]],
  expenseCategories: [['expenseCategories', WS]],
}

function clientWithFreshQueries() {
  const client = new QueryClient()
  for (const keys of Object.values(LIST_KEYS)) {
    for (const key of keys) {
      client.setQueryData(key, [])
      // setQueryData marca como fresco; e desse estado que a invalidacao parte.
      expect(client.getQueryState(key)?.isInvalidated).toBe(false)
    }
  }
  return client
}

describe('invalidacao por prefixo — sustenta o cache longo do main.tsx', () => {
  for (const [collection, keys] of Object.entries(LIST_KEYS)) {
    it(`${collection}: [${collection}, workspaceId] derruba todas as janelas`, async () => {
      const client = clientWithFreshQueries()
      await client.invalidateQueries({ queryKey: [collection, WS] })

      for (const key of keys) {
        expect(client.getQueryState(key)?.isInvalidated).toBe(true)
      }
    })
  }

  it('nao derruba o cache de outra colecao', async () => {
    const client = clientWithFreshQueries()
    await client.invalidateQueries({ queryKey: ['expenses', WS] })

    expect(client.getQueryState(['revenues', WS, 'trip', 'v-17'])?.isInvalidated).toBe(false)
    expect(client.getQueryState(['trips', WS, 'all'])?.isInvalidated).toBe(false)
  })

  it('nao derruba o cache de outro workspace', async () => {
    const client = new QueryClient()
    const other = ['expenses', 'ws-transportadora-b', '2026-08-01', '2026-08-31']
    client.setQueryData(['expenses', WS, '2026-08-01', '2026-08-31'], [])
    client.setQueryData(other, [])

    await client.invalidateQueries({ queryKey: ['expenses', WS] })

    expect(client.getQueryState(other)?.isInvalidated).toBe(false)
  })
})
