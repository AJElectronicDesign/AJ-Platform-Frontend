import { describe, expect, it } from 'vitest'
import { closingRatePercent, progressPercent, relativeTime, wholeQuantity } from '@/features/dashboard/domain/dashboard'

describe('dashboard', () => {
  it('computes the closing rate over closed quotes', () => {
    expect(closingRatePercent({ month: '2026-12', accepted: 12, rejected: 5, expired: 3 })).toBe(60)
    expect(closingRatePercent({ month: '2026-12', accepted: 0, rejected: 0, expired: 0 })).toBeNull()
  })

  it('shows whole quantities and progress', () => {
    expect(wholeQuantity('5.0000')).toBe('5')
    expect(progressPercent('3.0000', '5.0000')).toBe(60)
    expect(progressPercent('0', '0')).toBe(0)
  })

  it('describes recent times', () => {
    const now = new Date('2026-12-15T18:00:00.000Z')
    expect(relativeTime('2026-12-15T17:35:00.000Z', now)).toEqual({ unit: 'minutes', value: 25 })
    expect(relativeTime('2026-12-15T16:00:00.000Z', now)).toEqual({ unit: 'hours', value: 2 })
    expect(relativeTime('2026-12-14T17:00:00.000Z', now)).toEqual({ unit: 'yesterday' })
    expect(relativeTime('2026-12-13T17:00:00.000Z', now)).toEqual({ unit: 'days', value: 2 })
  })
})
