import type { ClientFormInput } from '@/features/clients/domain/client'
import type { CsfImportResult } from '@/features/clients/domain/client-repository'

function text(source: Record<string, unknown>, key: string): string | null {
  const value = source[key]

  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }

  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

export function parseCsfImport(value: unknown): CsfImportResult {
  if (!value || typeof value !== 'object') {
    throw new Error('The server returned an invalid CSF import.')
  }

  const record = value as Record<string, unknown>
  const address = (record.address && typeof record.address === 'object' ? record.address : {}) as Record<string, unknown>
  const regimes = Array.isArray(record.regimes) ? record.regimes : []
  const warnings = Array.isArray(record.warnings) ? record.warnings : []
  const existing = record.existingClient
  const fiscalPostalCode = text(record, 'fiscalPostalCode') ?? text(address, 'postalCode') ?? ''
  const addressPostalCode = text(address, 'postalCode') ?? text(record, 'fiscalPostalCode')

  return {
    rfc: text(record, 'rfc') ?? '',
    legalName: text(record, 'legalName') ?? '',
    fiscalPostalCode,
    tradeName: text(record, 'tradeName'),
    email: text(record, 'email'),
    phone: text(record, 'phone'),
    phoneCountryCode: text(record, 'phoneCountryCode'),
    status: text(record, 'status') ?? '',
    address: {
      street: text(address, 'street'),
      exteriorNumber: text(address, 'exteriorNumber'),
      interiorNumber: text(address, 'interiorNumber'),
      colonia: text(address, 'colonia'),
      city: text(address, 'city') ?? text(address, 'municipality'),
      municipality: text(address, 'municipality'),
      state: text(address, 'state'),
      country: text(address, 'country'),
      postalCode: addressPostalCode,
    },
    regimes: regimes.map((item) => {
      const regime = (item ?? {}) as Record<string, unknown>
      return {
        code: text(regime, 'code'),
        description: text(regime, 'description') ?? '',
        active: regime.active !== false,
      }
    }),
    warnings: warnings.map((item) => {
      const warning = (item ?? {}) as Record<string, unknown>
      return {
        code: text(warning, 'code') ?? 'CSF_STATUS_NOT_ACTIVE',
        message: text(warning, 'message') ?? '',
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

function countryCode(value: string | null): string {
  if (!value) return ''
  const upper = value.trim().toUpperCase()
  if (upper === 'MEX' || upper === 'MEXICO') return 'MX'
  return /^[A-Z]{2}$/.test(upper) ? upper : ''
}

export function csfToFormPatch(result: CsfImportResult): Partial<ClientFormInput> {
  const regime = result.regimes.find((item) => item.active && item.code)?.code ?? ''
  const postalCode = result.address.postalCode ?? result.fiscalPostalCode

  return {
    rfc: result.rfc,
    legalName: result.legalName,
    fiscalPostalCode: result.fiscalPostalCode,
    postalCode,
    tradeName: result.tradeName ?? '',
    email: result.email ?? '',
    phone: result.phone ?? '',
    phoneCountryCode: result.phoneCountryCode ?? '',
    taxRegime: regime,
    street: result.address.street ?? '',
    exteriorNumber: result.address.exteriorNumber ?? '',
    interiorNumber: result.address.interiorNumber ?? '',
    colonia: result.address.colonia ?? '',
    city: result.address.city ?? result.address.municipality ?? '',
    state: result.address.state ?? '',
    country: countryCode(result.address.country),
  }
}
