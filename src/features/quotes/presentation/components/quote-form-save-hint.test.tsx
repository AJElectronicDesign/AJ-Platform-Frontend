import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { emptyQuoteForm } from '@/features/quotes/domain/quote'
import { QuoteForm } from '@/features/quotes/presentation/components/quote-form'
import { I18nProvider } from '@/shared/i18n'

vi.mock('@/features/clients/presentation/use-client-repository', () => ({
  useClientRepository: () => null,
}))

function renderForm(saveHint: string | null) {
  window.localStorage.setItem('aj-locale', 'es')
  return render(
    <I18nProvider>
      <MemoryRouter>
        <QuoteForm
          mode="edit"
          quoteId="q1"
          initial={emptyQuoteForm('')}
          lockedClient={null}
          submitting={false}
          fieldErrors={{}}
          banner={null}
          saveHint={saveHint}
          onSubmit={() => undefined}
          onCancel={() => undefined}
        />
      </MemoryRouter>
    </I18nProvider>,
  )
}

describe('QuoteForm save hint', () => {
  it('tells that a saved preview takes the new amounts', () => {
    renderForm('La vista previa se actualizará con los nuevos montos.')
    expect(screen.getByText('La vista previa se actualizará con los nuevos montos.')).toBeTruthy()
  })

  it('shows nothing when there is no saved preview', () => {
    renderForm(null)
    expect(screen.queryByText('La vista previa se actualizará con los nuevos montos.')).toBeNull()
  })
})
