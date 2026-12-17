import type { DashboardSummary } from '@/features/dashboard/domain/dashboard'
import { parseDashboardSummary } from '@/features/dashboard/infrastructure/parse-dashboard'
import { httpRequest } from '@/shared/infrastructure/http/http-client'

export interface DashboardRepository {
  summary(options?: { signal?: AbortSignal }): Promise<DashboardSummary>
}

export class HttpDashboardRepository implements DashboardRepository {
  summary(options?: { signal?: AbortSignal }): Promise<DashboardSummary> {
    return httpRequest<unknown>('/dashboard/summary', { signal: options?.signal }).then(parseDashboardSummary)
  }
}
