import { describe, expect, it } from 'vitest'
import { applyPartToAllCards, emptyAssemblyForm, emptyCard, setCardPart } from '@/features/quotes/domain/assembly'

function twoCards() {
  const form = emptyAssemblyForm()
  form.cards = [emptyCard('Tarjeta 1'), emptyCard('Tarjeta 2')]
  return form
}

describe('card parts', () => {
  it('turns off only the assembly of one card and keeps the rest', () => {
    const form = twoCards()
    const next = setCardPart(form, form.cards[0]!.key, 'includeAssembly', false)
    expect(next.cards).toHaveLength(2)
    expect(next.cards[0]).toMatchObject({ includeComponents: true, includePcb: true, includeAssembly: false })
    expect(next.cards[1]).toMatchObject({ includeComponents: true, includePcb: true, includeAssembly: true })
  })

  it('removes a card left without parts, but never the only card', () => {
    let form = twoCards()
    const key = form.cards[1]!.key
    form = setCardPart(form, key, 'includeComponents', false)
    form = setCardPart(form, key, 'includePcb', false)
    form = setCardPart(form, key, 'includeAssembly', false)
    expect(form.cards.map((card) => card.name)).toEqual(['Tarjeta 1'])

    const only = form.cards[0]!.key
    form = setCardPart(form, only, 'includeComponents', false)
    form = setCardPart(form, only, 'includePcb', false)
    const same = setCardPart(form, only, 'includeAssembly', false)
    expect(same).toBe(form)
    expect(same.cards[0]?.includeAssembly).toBe(true)
  })

  it('applies a part to every card and follows the cards in the quote flags', () => {
    const form = twoCards()
    form.cards[1]!.includeAssembly = false
    const off = applyPartToAllCards(form, 'includePcb', false)
    expect(off.cards.every((card) => !card.includePcb)).toBe(true)
    expect(off.includePcb).toBe(false)
    expect(off.includeComponents).toBe(true)

    const noComponents = applyPartToAllCards(off, 'includeComponents', false)
    expect(noComponents.cards.map((card) => card.name)).toEqual(['Tarjeta 1'])

    const back = applyPartToAllCards(noComponents, 'includePcb', true)
    expect(back.includePcb).toBe(true)
    expect(back.cards[0]?.includePcb).toBe(true)
  })
})
