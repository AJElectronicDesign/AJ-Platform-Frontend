import { useState } from 'react'
import type { ReceivableRepository } from '@/features/receivables/domain/receivable-repository'
import { HttpReceivableRepository } from '@/features/receivables/infrastructure/http-receivable-repository'

export function useReceivableRepository(): ReceivableRepository {
  const [repository] = useState<ReceivableRepository>(() => new HttpReceivableRepository())
  return repository
}
