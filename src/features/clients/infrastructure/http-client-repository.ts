import type {
  ClientContact,
  ClientDetail,
  ClientList,
  CreateClientPayload,
  CreateContactPayload,
  ListClientsQuery,
  LogoUploadResult,
  PatchClientPayload,
  PatchContactPayload,
  SatCatalog,
} from '@/features/clients/domain/client'
import type { CsfImportResult } from '@/features/clients/domain/client-repository'
import type { PricingProfile } from '@/features/clients/domain/pricing-profile'
import type {
  ClientRepository,
  ClientRequestOptions,
} from '@/features/clients/domain/client-repository'
import { httpRequest } from '@/shared/infrastructure/http/http-client'
import {
  parseClientEnvelope,
  parseClientList,
  parseContactEnvelope,
  parseLogoUpload,
  parseSatCatalog,
} from '@/features/clients/infrastructure/parse-client'

function clientPath(id: string, suffix = ''): string {
  return `/clients/${encodeURIComponent(id)}${suffix}`
}

export function clientListPath(query: ListClientsQuery): string {
  const params = new URLSearchParams()
  const q = query.q?.trim()

  if (q) {
    params.set('q', q.slice(0, 100))
  }

  params.set('active', query.active)
  params.set('page', String(query.page))
  params.set('pageSize', String(query.pageSize))

  return `/clients?${params.toString()}`
}

export class HttpClientRepository implements ClientRepository {
  list(query: ListClientsQuery, options?: ClientRequestOptions): Promise<ClientList> {
    return httpRequest<unknown>(clientListPath(query), { signal: options?.signal }).then(parseClientList)
  }

  get(id: string, options?: ClientRequestOptions): Promise<ClientDetail> {
    return httpRequest<unknown>(clientPath(id), { signal: options?.signal }).then(parseClientEnvelope)
  }

  create(body: CreateClientPayload): Promise<ClientDetail> {
    return httpRequest<unknown>('/clients', { method: 'POST', body }).then(parseClientEnvelope)
  }

  update(id: string, body: PatchClientPayload): Promise<ClientDetail> {
    return httpRequest<unknown>(clientPath(id), { method: 'PATCH', body }).then(parseClientEnvelope)
  }

  deactivate(id: string): Promise<ClientDetail> {
    return httpRequest<unknown>(clientPath(id, '/deactivate'), { method: 'POST' }).then(
      parseClientEnvelope,
    )
  }

  reactivate(id: string): Promise<ClientDetail> {
    return httpRequest<unknown>(clientPath(id, '/reactivate'), { method: 'POST' }).then(
      parseClientEnvelope,
    )
  }

  getLogo(id: string, options?: ClientRequestOptions): Promise<Blob> {
    return httpRequest<Blob>(clientPath(id, '/logo'), {
      responseType: 'blob',
      signal: options?.signal,
    })
  }

  uploadLogo(id: string, file: File): Promise<LogoUploadResult> {
    const body = new FormData()
    body.append('file', file)

    return httpRequest<unknown>(clientPath(id, '/logo'), { method: 'PUT', body }).then(parseLogoUpload)
  }

  async deleteLogo(id: string): Promise<void> {
    await httpRequest(clientPath(id, '/logo'), { method: 'DELETE' })
  }

  createContact(clientId: string, body: CreateContactPayload): Promise<ClientContact> {
    return httpRequest<unknown>(clientPath(clientId, '/contacts'), { method: 'POST', body }).then(
      parseContactEnvelope,
    )
  }

  updateContact(
    clientId: string,
    contactId: string,
    body: PatchContactPayload,
  ): Promise<ClientContact> {
    return httpRequest<unknown>(clientPath(clientId, `/contacts/${encodeURIComponent(contactId)}`), {
      method: 'PATCH',
      body,
    }).then(parseContactEnvelope)
  }

  async deleteContact(clientId: string, contactId: string): Promise<void> {
    await httpRequest(clientPath(clientId, `/contacts/${encodeURIComponent(contactId)}`), {
      method: 'DELETE',
    })
  }

  getSatCatalog(options?: ClientRequestOptions): Promise<SatCatalog> {
    return httpRequest<unknown>('/catalogs/sat', { signal: options?.signal }).then(parseSatCatalog)
  }

  importCsf(file: File): Promise<CsfImportResult> {
    const body = new FormData()
    body.append('file', file)
    return httpRequest<unknown>('/clients/csf-import', { method: 'POST', body }).then(parseCsfImport)
  }

  getPricingProfile(id: string, options?: ClientRequestOptions): Promise<PricingProfile> {
    return httpRequest<unknown>(clientPath(id, '/pricing-profile'), { signal: options?.signal }).then(
      parsePricingProfile,
    )
  }
}

function parseCsfImport(value: unknown): CsfImportResult {
  if (!value || typeof value !== 'object') {
    throw new Error('The server returned an invalid CSF import.')
  }
  const record = value as Record<string, unknown>
  const address = (record.address ?? {}) as Record<string, unknown>
  const text = (source: Record<string, unknown>, key: string): string | null =>
    typeof source[key] === 'string' ? source[key] : null
  const regimes = Array.isArray(record.regimes) ? record.regimes : []
  const warnings = Array.isArray(record.warnings) ? record.warnings : []
  const existing = record.existingClient
  return {
    rfc: typeof record.rfc === 'string' ? record.rfc : '',
    legalName: typeof record.legalName === 'string' ? record.legalName : '',
    fiscalPostalCode: typeof record.fiscalPostalCode === 'string' ? record.fiscalPostalCode : '',
    tradeName: text(record, 'tradeName'),
    email: text(record, 'email'),
    status: typeof record.status === 'string' ? record.status : '',
    address: {
      street: text(address, 'street'),
      exteriorNumber: text(address, 'exteriorNumber'),
      interiorNumber: text(address, 'interiorNumber'),
      colonia: text(address, 'colonia'),
      city: text(address, 'city') ?? text(address, 'municipality'),
      municipality: text(address, 'municipality'),
      state: text(address, 'state'),
    },
    regimes: regimes.map((item) => {
      const regime = item as Record<string, unknown>
      return {
        code: typeof regime.code === 'string' ? regime.code : null,
        description: typeof regime.description === 'string' ? regime.description : '',
        active: regime.active !== false,
      }
    }),
    warnings: warnings.map((item) => {
      const warning = item as Record<string, unknown>
      return {
        code: typeof warning.code === 'string' ? warning.code : 'CSF_STATUS_NOT_ACTIVE',
        message: typeof warning.message === 'string' ? warning.message : '',
      }
    }),
    existingClient:
      existing && typeof existing === 'object'
        ? {
            id: String((existing as Record<string, unknown>).id ?? ''),
            legalName: String((existing as Record<string, unknown>).legalName ?? ''),
          }
        : null,
  }
}

function parsePricingProfile(value: unknown): PricingProfile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('The server returned an invalid pricing profile.')
  }

  const envelope = value as Record<string, unknown>
  const record = envelope.pricingProfile

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error('The server returned an invalid pricing profile.')
  }

  const profile = record as Record<string, unknown>
  const text = (key: string): string => {
    const field = profile[key]

    if (typeof field !== 'string') {
      throw new Error('The server returned an invalid pricing profile.')
    }

    return field
  }

  return {
    clientId: text('clientId'),
    persisted: profile.persisted === true,
    updatedAt: profile.updatedAt == null ? null : text('updatedAt'),
    ivaFactor: text('ivaFactor'),
    isrFactor: text('isrFactor'),
    dhlUsd: text('dhlUsd'),
    ajComponentsCash: text('ajComponentsCash'),
    ajComponents30: text('ajComponents30'),
    ajComponents60: text('ajComponents60'),
    ajComponents90: text('ajComponents90'),
    ajComponents120: text('ajComponents120'),
    ajDigikey: text('ajDigikey'),
    ajPcb: text('ajPcb'),
    ajAssembly: text('ajAssembly'),
    releaseFactor: text('releaseFactor'),
  }
}
