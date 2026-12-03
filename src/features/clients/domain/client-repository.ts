import type { PricingProfile } from '@/features/clients/domain/pricing-profile'
import type {
  ClientDetail,
  ClientList,
  CreateClientPayload,
  CreateContactPayload,
  ListClientsQuery,
  LogoUploadResult,
  PatchClientPayload,
  PatchContactPayload,
  SatCatalog,
  ClientContact,
} from '@/features/clients/domain/client'

export interface ClientRequestOptions {
  signal?: AbortSignal
}

export interface ClientRepository {
  list(query: ListClientsQuery, options?: ClientRequestOptions): Promise<ClientList>
  get(id: string, options?: ClientRequestOptions): Promise<ClientDetail>
  create(body: CreateClientPayload): Promise<ClientDetail>
  update(id: string, body: PatchClientPayload): Promise<ClientDetail>
  deactivate(id: string): Promise<ClientDetail>
  reactivate(id: string): Promise<ClientDetail>
  getLogo(id: string, options?: ClientRequestOptions): Promise<Blob>
  uploadLogo(id: string, file: File): Promise<LogoUploadResult>
  deleteLogo(id: string): Promise<void>
  createContact(clientId: string, body: CreateContactPayload): Promise<ClientContact>
  updateContact(
    clientId: string,
    contactId: string,
    body: PatchContactPayload,
  ): Promise<ClientContact>
  deleteContact(clientId: string, contactId: string): Promise<void>
  getSatCatalog(options?: ClientRequestOptions): Promise<SatCatalog>
  getPricingProfile(id: string, options?: ClientRequestOptions): Promise<PricingProfile>
  importCsf(file: File): Promise<CsfImportResult>
}

export interface CsfImportResult {
  rfc: string
  legalName: string
  fiscalPostalCode: string
  tradeName: string | null
  email: string | null
  phone: string | null
  phoneCountryCode: string | null
  status: string
  address: {
    street: string | null
    exteriorNumber: string | null
    interiorNumber: string | null
    colonia: string | null
    city: string | null
    municipality: string | null
    state: string | null
    country: string | null
    postalCode: string | null
  }
  regimes: { code: string | null; description: string; active: boolean }[]
  warnings: { code: string; message: string }[]
  existingClient: { id: string; legalName: string } | null
}
