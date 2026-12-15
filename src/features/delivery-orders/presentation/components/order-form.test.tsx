import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { emptyManualOrder } from '@/features/delivery-orders/domain/forms'
import { OrderForm } from '@/features/delivery-orders/presentation/components/order-form'
import { I18nProvider } from '@/shared/i18n'

describe('OrderForm', () => {
  it('marks a duplicate order number in red', () => {
    window.localStorage.setItem('aj-locale', 'es')
    render(
      <I18nProvider>
        <OrderForm
          mode="create"
          values={{ ...emptyManualOrder(), orderNumber: 'OC-100' }}
          lines={null}
          client={null}
          fieldErrors={{ orderNumber: 'Esta orden de compra ya existe' }}
          banner={null}
          submitting={false}
          onChange={() => undefined}
          onLines={() => undefined}
          onClient={() => undefined}
          onClearClient={() => undefined}
          onSubmit={() => undefined}
          onCancel={() => undefined}
        />
      </I18nProvider>,
    )

    const input = screen.getByRole('textbox', { name: /Orden de compra/ })
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Esta orden de compra ya existe')).toBeTruthy()
    expect(input.className).toContain('aria-invalid:border-red-600')
  })

  it('takes the quantity as a whole number', () => {
    window.localStorage.setItem('aj-locale', 'en')
    const onChange = vi.fn()
    render(
      <I18nProvider>
        <OrderForm
          mode="create"
          values={{ ...emptyManualOrder(), quantity: '10' }}
          lines={null}
          client={null}
          fieldErrors={{}}
          banner={null}
          submitting={false}
          onChange={onChange}
          onLines={() => undefined}
          onClient={() => undefined}
          onClearClient={() => undefined}
          onSubmit={() => undefined}
          onCancel={() => undefined}
        />
      </I18nProvider>,
    )

    const input = screen.getByRole('spinbutton', { name: /Quantity/ })
    expect(input).toHaveProperty('value', '10')
    expect(input.getAttribute('step')).toBe('1')
    fireEvent.change(input, { target: { value: '12' } })
    expect(onChange).toHaveBeenCalledWith({ quantity: '12' })
  })
})
