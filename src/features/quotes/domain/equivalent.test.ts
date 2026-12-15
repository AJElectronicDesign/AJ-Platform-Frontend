import { describe, expect, it } from 'vitest'
import { equivalentMxn } from '@/features/quotes/domain/equivalent'

describe('equivalentMxn', () => {
  it('adds USD at the rate to MXN with 2 decimals', () => {
    expect(equivalentMxn({ MXN: '51288.36', USD: '120.50' }, '17.95')).toBe('53451.34')
    expect(equivalentMxn({ MXN: '0.00', USD: '0.005' }, '17.95')).toBe('0.09')
  })

  it('equals MXN when USD is 0', () => {
    expect(equivalentMxn({ MXN: '51288.36', USD: '0.00' }, '17.95')).toBe('51288.36')
  })

  it('is null without a valid rate', () => {
    expect(equivalentMxn({ MXN: '1.00', USD: '1.00' }, '')).toBeNull()
    expect(equivalentMxn({ MXN: '1.00', USD: '1.00' }, '0')).toBeNull()
  })
})
