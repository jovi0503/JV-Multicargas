import { describe, expect, it } from 'vitest'
import {
  cpfField,
  documentField,
  formatDocument,
  formatPlate,
  normalizePlate,
  optionalNumberText,
  plateField,
  toNumber,
} from './validation'

describe('placa', () => {
  it('aceita o formato antigo com e sem hifen', () => {
    expect(plateField.parse('JQP-2E47')).toBe('JQP2E47')
    expect(plateField.parse('abc1234')).toBe('ABC1234')
  })

  it('aceita Mercosul', () => {
    expect(plateField.parse('ABC1D23')).toBe('ABC1D23')
  })

  it('recusa placa malformada', () => {
    expect(plateField.safeParse('AB123').success).toBe(false)
    expect(plateField.safeParse('12345678').success).toBe(false)
  })

  it('normaliza para o mesmo valor, escrevendo de jeitos diferentes', () => {
    expect(normalizePlate('jqp 2e47')).toBe(normalizePlate('JQP-2E47'))
  })

  it('formata para exibicao sem inventar hifen no Mercosul', () => {
    expect(formatPlate('ABC1234')).toBe('ABC-1234')
    expect(formatPlate('ABC1D23')).toBe('ABC1D23')
  })
})

describe('numero opcional vindo de input', () => {
  const field = optionalNumberText('Ano inválido.', { min: 1950, max: 2030 })

  it('aceita vazio', () => {
    expect(field.safeParse('').success).toBe(true)
    expect(field.safeParse(undefined).success).toBe(true)
  })

  it('aceita dentro da faixa e recusa fora', () => {
    expect(field.safeParse('2021').success).toBe(true)
    expect(field.safeParse('1800').success).toBe(false)
    expect(field.safeParse('abc').success).toBe(false)
  })

  it('vazio vira undefined, nao zero', () => {
    expect(toNumber('')).toBeUndefined()
    expect(toNumber('   ')).toBeUndefined()
    expect(toNumber('0')).toBe(0)
    expect(toNumber('487320')).toBe(487320)
  })
})

describe('documentos', () => {
  it('CPF aceita 11 digitos com ou sem mascara', () => {
    expect(cpfField.parse('123.456.789-01')).toBe('12345678901')
    expect(cpfField.safeParse('123456').success).toBe(false)
  })

  it('documento aceita CPF ou CNPJ', () => {
    expect(documentField.parse('12345678901')).toBe('12345678901')
    expect(documentField.parse('12345678000199')).toBe('12345678000199')
    expect(documentField.safeParse('123').success).toBe(false)
  })

  it('formata para exibicao', () => {
    expect(formatDocument('12345678901')).toBe('123.456.789-01')
    expect(formatDocument('12345678000199')).toBe('12.345.678/0001-99')
    expect(formatDocument(undefined)).toBe('—')
  })
})
