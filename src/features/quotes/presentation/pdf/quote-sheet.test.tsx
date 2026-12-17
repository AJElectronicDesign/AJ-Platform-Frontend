import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { QuotePreview } from '@/features/quotes/domain/preview'
import { QuoteSheet } from '@/features/quotes/presentation/pdf/quote-sheet'
import { focusFirstQuoteField } from '@/features/quotes/presentation/messages'

function preview(): QuotePreview {
  return {
    persisted: false,
    locale: 'es',
    issuedOn: '2025-05-20',
    city: 'Zapopan, Jalisco',
    projectName: 'GlueGun',
    companyName: 'AJ Electronic Design',
    attentionTo: 'Compras',
    requestedByName: 'Ana',
    requestedByEmail: 'ana@example.com',
    paymentTerms: 'net_30',
    notes: null,
    addVat: true,
    showVatBreakdown: false,
    rows: [
      { position: 1, kind: 'custom', cardId: null, description: 'Linea', quantity: '1', unitPrice: '1', lineTotal: '1.00' },
    ],
    subtotal: '1.00',
    vatAmount: '0.00',
    total: '1.00',
    signedByName: null,
    signedByEmail: null,
    signedAt: null,
    issuer: {
      legalName: 'AJ ELECTRONIC DESIGN S.A DE C.V',
      address: 'Enrique Díaz de León 157, Miguel de la Madrid, Zapopan, Jalisco',
      phone: '33 27 33 09 62',
      email: 'contact@aj-electronic-design.com',
    },
  }
}

function sheet(clientLogoUrl: string | null) {
  return render(
    <QuoteSheet
      preview={preview()}
      folio="MABE_00001"
      currency="MXN"
      cards={[]}
      shippingCompany="Mabe"
      clientLogoUrl={clientLogoUrl}
      pcbUrls={{}}
      onChange={() => undefined}
    />,
  )
}

function shippingPreview(): QuotePreview {
  return {
    ...preview(),
    addVat: false,
    showVatBreakdown: true,
    rows: [
      {
        position: 1,
        kind: 'shipping',
        cardId: null,
        description: 'Envío a Guadalajara',
        quantity: '1.0000',
        unitPrice: '50.0000',
        lineTotal: '0.00',
      },
    ],
    subtotal: '0.00',
    vatAmount: '0.00',
    total: '0.00',
  }
}

function EditableSheet() {
  const [value, setValue] = useState(shippingPreview())
  return (
    <QuoteSheet
      preview={value}
      folio="GMB_00007"
      currency="MXN"
      cards={[]}
      shippingCompany="GMB"
      clientLogoUrl={null}
      pcbUrls={{}}
      vatRate="0.1600"
      onChange={setValue}
    />
  )
}

describe('QuoteSheet totals', () => {
  it('recalculates a line of 50 × 2 and the VAT totals', () => {
    render(<EditableSheet />)
    fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '2' } })

    expect(screen.getByLabelText('Cantidad')).toHaveProperty('value', '2')
    expect(screen.getByText('Subtotal')).toBeTruthy()
    expect(screen.getByText('IVA')).toBeTruthy()
    expect(screen.getByText('Total')).toBeTruthy()
    expect(screen.getAllByText('$100.00').length).toBeGreaterThan(0)
    expect(screen.getByText('$16.00')).toBeTruthy()
    expect(screen.getByText('$116.00')).toBeTruthy()
    expect(screen.queryByText(/sin IVA|con IVA/i)).toBeNull()
  })

  it('shows only Total when prices already include VAT', () => {
    const initial = { ...shippingPreview(), addVat: true, showVatBreakdown: false, vatAmount: '0.00', total: '50.00' }
    function Included() {
      const [value, setValue] = useState(initial)
      return (
        <QuoteSheet
          preview={value}
          folio="GMB_00008"
          currency="MXN"
          cards={[]}
          shippingCompany="GMB"
          clientLogoUrl={null}
          pcbUrls={{}}
          vatRate="0.1600"
          onChange={setValue}
        />
      )
    }
    render(<Included />)
    expect(screen.getByText('Total')).toBeTruthy()
    expect(screen.queryByText('Subtotal')).toBeNull()
    expect(screen.queryByText('IVA')).toBeNull()
  })
})

describe('QuoteSheet rows', () => {
  it('adds a custom row and removes only that row', () => {
    render(<EditableSheet />)
    expect(screen.queryByRole('button', { name: 'Quitar' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Agregar fila' }))
    // Two rows: shipping and the new one both get Quitar.
    expect(screen.getAllByRole('button', { name: 'Quitar' })).toHaveLength(2)
    fireEvent.change(screen.getAllByLabelText('Cantidad')[1]!, { target: { value: '2' } })
    fireEvent.change(screen.getAllByLabelText('Costo unitario')[1]!, { target: { value: '10.005' } })
    expect(screen.getAllByText('$20.01').length).toBeGreaterThan(0)
    fireEvent.click(screen.getAllByRole('button', { name: 'Quitar' })[1]!)
    expect(screen.queryByRole('button', { name: 'Quitar' })).toBeNull()
    expect(screen.getAllByLabelText('Cantidad')).toHaveLength(1)
    expect((screen.getByLabelText('Costo unitario') as HTMLInputElement).value).toContain('50')
  })

  it('shows Quitar on every row, shipping included, and removing shipping reprices the total', () => {
    function AssemblySheet() {
      const [value, setValue] = useState<QuotePreview>({
        ...preview(),
        rows: [
          { position: 1, kind: 'components', cardId: null, description: 'Componentes "AJ"', quantity: '1', unitPrice: '5047.86', lineTotal: '5047.86' },
          { position: 2, kind: 'pcb', cardId: null, description: 'Fabricación de PCB "AJ"', quantity: '1', unitPrice: '3566.24', lineTotal: '3566.24' },
          { position: 3, kind: 'assembly', cardId: null, description: 'Ensamble "AJ"', quantity: '1', unitPrice: '8989.22', lineTotal: '8989.22' },
          { position: 4, kind: 'shipping', cardId: null, description: 'Envío GDL – Mabe', quantity: '1', unitPrice: '250', lineTotal: '250.00' },
        ],
        subtotal: '17853.32',
        total: '17853.32',
      })
      return (
        <QuoteSheet preview={value} folio="MB_00005" currency="MXN" cards={[]} shippingCompany="Mabe" clientLogoUrl={null} pcbUrls={{}} onChange={setValue} />
      )
    }
    render(<AssemblySheet />)
    const buttons = screen.getAllByRole('button', { name: 'Quitar' })
    expect(buttons).toHaveLength(4)
    for (const button of buttons) expect(button.closest('tr')).toBeTruthy()
    expect(screen.getByText('$17,853.32')).toBeTruthy()
    fireEvent.click(buttons[3] as HTMLElement)
    expect(screen.queryByDisplayValue('Envío GDL – Mabe')).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Quitar' })).toHaveLength(3)
    expect(screen.getByText('$17,603.32')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: 'Quitar' })[1] as HTMLElement)
    expect(screen.queryByDisplayValue('Fabricación de PCB "AJ"')).toBeNull()
    expect(screen.getByText('$14,037.08')).toBeTruthy()
  })

  it('marks an invalid custom price and focuses that field', () => {
    render(
      <QuoteSheet
        preview={shippingPreview()}
        folio="GMB_00007"
        currency="MXN"
        cards={[]}
        shippingCompany="GMB"
        clientLogoUrl={null}
        pcbUrls={{}}
        errors={{ 'rows.0.unitPrice': 'Máximo 4 decimales.' }}
        onChange={() => undefined}
      />,
    )
    const price = screen.getByLabelText('Costo unitario')
    expect(price.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Máximo 4 decimales.')).toBeTruthy()
    expect(focusFirstQuoteField({ 'rows.0.unitPrice': 'Máximo 4 decimales.' })).toBe(true)
    expect(document.activeElement).toBe(price)
  })
})

describe('QuoteSheet images', () => {
  it('shows an image column with the line thumbnail only for Servicio/Material', () => {
    const { container } = render(
      <QuoteSheet
        preview={preview()}
        folio="GMB_00012"
        currency="MXN"
        cards={[]}
        shippingCompany="GMB"
        clientLogoUrl={null}
        pcbUrls={{}}
        showLineImages
        showItemColumn
        lineImageUrls={{ 1: 'blob:line' }}
        onChange={() => undefined}
      />,
    )
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Ítem',
      'Descripción',
      'Cantidad',
      'Costo unitario',
      'Imagen',
      'Total MXN',
    ])
    expect(container.querySelector('.sheet-line-image')?.getAttribute('src')).toBe('blob:line')
    expect(container.querySelector('td.sheet-item')?.textContent).toBe('1')
  })

  it('numbers project rows and omits the image column', () => {
    const document = preview()
    document.rows = [
      { position: 1, kind: 'custom', cardId: null, description: 'Uno', quantity: '1', unitPrice: '1', lineTotal: '1.00' },
      { position: 2, kind: 'custom', cardId: null, description: 'Dos', quantity: '1', unitPrice: '1', lineTotal: '1.00' },
    ]
    const { container } = render(
      <QuoteSheet
        preview={document}
        folio="GMB_00012"
        currency="MXN"
        cards={[]}
        shippingCompany="GMB"
        clientLogoUrl={null}
        pcbUrls={{}}
        showItemColumn
        onChange={() => undefined}
      />,
    )
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Ítem',
      'Descripción',
      'Cantidad',
      'Costo unitario',
      'Total MXN',
    ])
    expect([...container.querySelectorAll('td.sheet-item')].map((cell) => cell.textContent)).toEqual(['1', '2'])
    expect(screen.queryByRole('columnheader', { name: 'Imagen' })).toBeNull()
  })

  it('leaves the image cell empty and hides the column when the quote is not Servicio/Material', () => {
    const { container } = render(
      <QuoteSheet
        preview={preview()}
        folio="GMB_00012"
        currency="MXN"
        cards={[]}
        shippingCompany="GMB"
        clientLogoUrl={null}
        pcbUrls={{}}
        onChange={() => undefined}
      />,
    )
    expect(screen.queryByRole('columnheader', { name: 'Imagen' })).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Ítem' })).toBeNull()
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Descripción',
      'Costo unitario',
      'Cantidad',
      'Total MXN',
    ])
    expect(container.querySelector('.sheet-line-image')).toBeNull()
  })

  it('shows the assembly PCB thumbnail inside the fabrication description, under the lead time', () => {
    const document = preview()
    document.rows = [
      {
        position: 1,
        kind: 'pcb',
        cardId: null,
        description: 'Fabricación de PCB "TRBA"\nTiempo de entrega 8 a 12 días',
        quantity: '1',
        unitPrice: '1',
        lineTotal: '1.00',
      },
    ]
    const { container } = render(
      <QuoteSheet
        preview={document}
        folio="GMB_00012"
        currency="MXN"
        cards={[]}
        shippingCompany="GMB"
        clientLogoUrl={null}
        pcbUrls={{}}
        assemblyImageUrl="blob:pcb"
        onChange={() => undefined}
      />,
    )
    const thumb = container.querySelector('.sheet-assembly-thumb')
    expect(thumb?.getAttribute('src')).toBe('blob:pcb')
    expect(container.querySelector('.sheet-assembly-image')).toBeNull()
    const cell = thumb?.closest('td')
    const lead = cell?.querySelector('input[value="Tiempo de entrega 8 a 12 días"]')
    expect(lead).toBeTruthy()
    expect(cell && lead && thumb ? lead.compareDocumentPosition(thumb) & Node.DOCUMENT_POSITION_FOLLOWING : 0).toBeTruthy()
  })
})

describe('QuoteSheet client logo', () => {
  it('renders nothing when the client has no logo', () => {
    const { container } = sheet(null)
    expect(container.querySelector('.sheet-client-logo')).toBeNull()
    expect(container.querySelector('.has-logo')).toBeNull()
    expect(screen.getByDisplayValue('GlueGun')).toBeTruthy()
  })

  it('renders the client logo without a placeholder when one exists', () => {
    const { container } = sheet('blob:client-logo')
    const logo = container.querySelector('.sheet-client-logo')
    expect(logo).toBeTruthy()
    expect(logo).toHaveProperty('getAttribute')
    expect(logo?.getAttribute('src')).toBe('blob:client-logo')
    expect(container.querySelector('.has-logo')).toBeTruthy()
  })
})
