import { describe, expect, it } from 'vitest'
import { allCards, applyPartToAllCards, emptiesCards, emptyAssemblyForm, emptyCard } from '@/features/quotes/domain/assembly'

function twoCards() {
  const form = emptyAssemblyForm()
  form.cards = [emptyCard('Tarjeta 1'), emptyCard('Tarjeta 2')]
  return form
}

describe('card parts', () => {
  it('turns a part off and on again on every card', () => {
    const off = applyPartToAllCards(twoCards(), 'includeAssembly', false)
    expect(off.cards.every((card) => !card.includeAssembly && card.includeComponents && card.includePcb)).toBe(true)
    expect(allCards(off, 'includeAssembly')).toBe(false)
    const on = applyPartToAllCards(off, 'includeAssembly', true)
    expect(on.cards.every((card) => card.includeAssembly)).toBe(true)
  })

  it('shows a part checked only while every card has it, and checking it adds it back to all', () => {
    const form = twoCards()
    form.cards[1]!.includePcb = false
    expect(allCards(form, 'includePcb')).toBe(false)
    const on = applyPartToAllCards(form, 'includePcb', true)
    expect(on.cards.every((card) => card.includePcb)).toBe(true)
    expect(on.includePcb).toBe(true)
  })

  it('removes a card left without parts and never removes the last one', () => {
    const form = twoCards()
    form.cards[1]!.includeComponents = false
    form.cards[1]!.includePcb = false
    const next = applyPartToAllCards(form, 'includeAssembly', false)
    expect(next.cards.map((card) => card.name)).toEqual(['Tarjeta 1'])

    const only = applyPartToAllCards(next, 'includeComponents', false)
    expect(only.cards[0]).toMatchObject({ includeComponents: false, includePcb: true, includeAssembly: false })
    expect(emptiesCards(only, 'includePcb')).toBe(true)
    expect(applyPartToAllCards(only, 'includePcb', false)).toBe(only)
  })
})
