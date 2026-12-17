import type { ReactNode } from 'react'
import { Container } from '@/shared/components/container'
import { cn } from '@/shared/utils/cn'

export function QuotesPage({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <section className="min-h-[calc(100vh-4rem)] bg-surface lg:min-h-[calc(100vh-4.25rem)]">
      <Container className={cn('py-8 sm:py-10', wide && 'max-w-[1600px]')}>{children}</Container>
    </section>
  )
}
