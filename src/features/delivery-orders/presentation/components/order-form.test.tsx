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
          fieldErrors={{ orderNumber: 'Este número de orden ya existe' }}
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

    const input = screen.getByRole('textbox', { name: /Número de orden/ })
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Este número de orden ya existe')).toBeTruthy()
    expect(input.className).toContain('aria-invalid:border-red-600')
  })

  it('keeps a typed quantity instead of padding zeros', () => {
    window.localStorage.setItem('aj-locale', 'en')
    const onChange = vi.fn()
    render(
      <I18nProvider>
        <OrderForm
          mode="create"
          values={{ ...emptyManualOrder(), quantity: '10.5' }}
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

    const input = screen.getByRole('textbox', { name: /Quantity/ })
    expect(input).toHaveProperty('value', '10.5')
    fireEvent.change(input, { target: { value: '10.50' } })
    expect(onChange).toHaveBeenCalledWith({ quantity: '10.50' })
  })
})
