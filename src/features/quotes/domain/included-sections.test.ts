import { describe, expect, it } from 'vitest'
import type { AssemblyCalculation } from '@/features/quotes/domain/assembly'
import { applyIncludedSections, previewWithoutExcludedSections, totalsFromDisplayedLines } from '@/features/quotes/domain/included-sections'
import type { PreviewKind, QuotePreview } from '@/features/quotes/domain/preview'

function row(kind: PreviewKind, amount: string) {
  return {
    position: 1,
    kind,
    cardId: null,
    description: kind,
    quantity: '1',
    unitPrice: amount,
    lineTotal: amount,
  }
}

function document(): QuotePreview {
  return {
    persisted: false,
    locale: 'es',
    issuedOn: '2026-12-08',
    city: null,
    projectName: null,
    companyName: null,
    attentionTo: null,
    requestedByName: null,
    requestedByEmail: null,
    paymentTerms: 'net_30',
    notes: null,
    addVat: true,
    showVatBreakdown: false,
    rows: [row('components', '100.00'), row('pcb', '50.00'), row('assembly', '200.00'), row('shipping', '10.00')],
    subtotal: '360.00',
    vatAmount: '0.00',
    total: '360.00',
    signedByName: null,
    signedByEmail: null,
    signedAt: null,
    issuer: { legalName: 'AJ', address: 'Zapopan', phone: '33', email: 'a@b.c' },
  }
}

function calculation(): AssemblyCalculation {
  const preview = document()
  return {
    currency: 'MXN',
    assembly: { addVat: true } as AssemblyCalculation['assembly'],
    lines: [
      { description: 'Componentes', quantity: '1', unitPrice: '100.00', lineTotal: '100.00', source: 'calc', calcSection: 'components' },
      { description: 'PCB', quantity: '1', unitPrice: '50.00', lineTotal: '50.00', source: 'calc', calcSection: 'pcb' },
      { description: 'Ensamble', quantity: '1', unitPrice: '200.00', lineTotal: '200.00', source: 'calc', calcSection: 'assembly' },
    ],
    preview,
    subtotal: preview.subtotal,
    vatAmount: preview.vatAmount,
    total: preview.total,
  }
}

describe('included sections', () => {
  it('keeps every section when both flags are on', () => {
    const source = document()
    const next = previewWithoutExcludedSections(source, { includeComponents: true, includePcb: true })
    expect(next).toBe(source)
    expect(next.total).toBe('360.00')
  })

  it('drops components, PCB, or both from the preview total and keeps assembly and shipping', () => {
    const assemblyAndPcb = previewWithoutExcludedSections(document(), { includeComponents: false, includePcb: true })
    expect(assemblyAndPcb.rows.map((row) => row.kind)).toEqual(['pcb', 'assembly', 'shipping'])
    expect(assemblyAndPcb.total).toBe('260.00')

    const assemblyAndComponents = previewWithoutExcludedSections(document(), { includeComponents: true, includePcb: false })
    expect(assemblyAndComponents.rows.map((row) => row.kind)).toEqual(['components', 'assembly', 'shipping'])
    expect(assemblyAndComponents.total).toBe('310.00')

    const assemblyOnly = previewWithoutExcludedSections(document(), { includeComponents: false, includePcb: false })
    expect(assemblyOnly.rows.map((row) => row.kind)).toEqual(['assembly', 'shipping'])
    expect(assemblyOnly.total).toBe('210.00')
  })

  it('drops the same sections from the live calculation lines', () => {
    const onlyAssembly = applyIncludedSections(calculation(), { includeComponents: false, includePcb: false })
    expect(onlyAssembly.lines.map((line) => line.calcSection)).toEqual(['assembly'])
    expect(onlyAssembly.preview?.rows.map((row) => row.kind)).toEqual(['assembly', 'shipping'])
    expect(onlyAssembly.total).toBe('210.00')
  })

  it('rebuilds the quote total from the lines that remain', () => {
    expect(totalsFromDisplayedLines(['100.00', '200.00'], false, '0.1600')).toEqual({
      subtotal: '300.00',
      vatAmount: '0.00',
      total: '300.00',
    })
    expect(totalsFromDisplayedLines(['100.00', '200.00'], true, '0.1600')).toEqual({
      subtotal: '300.00',
      vatAmount: '48.00',
      total: '348.00',
    })
  })
})
