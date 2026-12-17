import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from '@/shared/ui/dialog'

function AcceptHarness({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState('')
  return (
    <Dialog open title="Aceptar cotización" closeLabel="Cerrar" onClose={() => onClose()}>
      <label htmlFor="order">Orden de compra</label>
      <input id="order" value={value} onChange={(event) => setValue(event.target.value)} />
    </Dialog>
  )
}

function typeInto(field: HTMLInputElement, text: string) {
  for (const char of text) {
    expect(document.activeElement).toBe(field)
    fireEvent.change(field, { target: { value: field.value + char } })
  }
}

describe('Dialog focus', () => {
  it('focuses the first field once and keeps it there while typing with an inline onClose', () => {
    render(<AcceptHarness onClose={vi.fn()} />)
    const field = screen.getByLabelText('Orden de compra') as HTMLInputElement
    expect(document.activeElement).toBe(field)
    typeInto(field, '9005241')
    expect(field.value).toBe('9005241')
    expect(document.activeElement).toBe(field)
  })

  it('still closes with Escape using the latest onClose', () => {
    const onClose = vi.fn()
    render(<AcceptHarness onClose={onClose} />)
    typeInto(screen.getByLabelText('Orden de compra') as HTMLInputElement, 'AB')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('focuses the close button when there is no field', () => {
    render(
      <Dialog open title="Borrar certificado" closeLabel="Cerrar" onClose={() => undefined}>
        <button type="button">Borrar</button>
      </Dialog>,
    )
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cerrar' }))
  })
})
