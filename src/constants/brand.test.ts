import { describe, expect, it } from 'vitest'
import { initialsOf } from './brand'

describe('initialsOf — avatar da topbar', () => {
  it('usa a sigla quando a primeira palavra ja e uma', () => {
    // "BM" nao seria reconhecido; a empresa se chama BS.
    expect(initialsOf('BS Multicargas')).toBe('BS')
  })

  it('usa as iniciais das duas primeiras palavras', () => {
    expect(initialsOf('Sertão Transportes')).toBe('ST')
  })

  it('acentua sem quebrar', () => {
    expect(initialsOf('Ápice Óleo')).toBe('ÁÓ')
  })

  it('nome de uma palavra so', () => {
    expect(initialsOf('Transportadora')).toBe('T')
  })

  it('sigla de tres letras entra com as duas primeiras', () => {
    expect(initialsOf('TRK Logística')).toBe('TR')
  })

  it('espaco sobrando nao vira inicial vazia', () => {
    expect(initialsOf('  Sertão   Transportes  ')).toBe('ST')
  })

  it('nome vazio nao quebra a topbar', () => {
    expect(initialsOf('')).toBe('?')
    expect(initialsOf('   ')).toBe('?')
  })
})
