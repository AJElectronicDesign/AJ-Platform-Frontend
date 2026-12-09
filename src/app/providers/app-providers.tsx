import type { ReactNode } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '@/features/auth/presentation/auth-provider'
import { I18nProvider } from '@/shared/i18n'
import { ThemeProvider } from '@/shared/theme/theme-context'

export interface AppProvidersProps {
  children: ReactNode
}

const routerBasename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <BrowserRouter basename={routerBasename}>
      <I18nProvider>
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </I18nProvider>
    </BrowserRouter>
  )
}
