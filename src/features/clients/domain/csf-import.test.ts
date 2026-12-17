import { describe, expect, it } from 'vitest'
import { csfToFormPatch, parseCsfImport } from '@/features/clients/domain/csf-import'

const certificate = {
  rfc: 'XAXX010101000',
  personType: 'moral',
  legalName: 'ELECTRONICA DEL BAJIO',
  curp: null,
  fiscalPostalCode: '43200',
  tradeName: 'BAJIO',
  email: 'compras@bajio.example',
  phone: '3312345678',
  phoneCountryCode: '+52',
  status: 'ACTIVO',
  idCif: '123',
  address: {
    streetType: 'CALLE',
    street: 'HIDALGO',
    exteriorNumber: '20',
    interiorNumber: 'B',
    colonia: 'CENTRO',
    city: '',
    municipality: 'ZAPOPAN',
    state: 'JALISCO',
    country: 'MEX',
    postalCode: '43200',
  },
  regimes: [
    { description: 'General de Ley Personas Morales', code: '601', startDate: '2012-01-01', endDate: null, active: true },
  ],
  warnings: [],
  existingClient: null,
}

describe('CSF import mapping', () => {
  it('fills the address CP from address.postalCode and the fiscal CP from fiscalPostalCode', () => {
    const parsed = parseCsfImport(certificate)
    const form = csfToFormPatch(parsed)

    expect(form.postalCode).toBe('43200')
    expect(form.fiscalPostalCode).toBe('43200')
    expect(form.rfc).toBe('XAXX010101000')
    expect(form.legalName).toBe('ELECTRONICA DEL BAJIO')
    expect(form.tradeName).toBe('BAJIO')
    expect(form.taxRegime).toBe('601')
    expect(form.street).toBe('HIDALGO')
    expect(form.exteriorNumber).toBe('20')
    expect(form.interiorNumber).toBe('B')
    expect(form.colonia).toBe('CENTRO')
    expect(form.city).toBe('ZAPOPAN')
    expect(form.state).toBe('JALISCO')
    expect(form.email).toBe('compras@bajio.example')
    expect(form.phone).toBe('3312345678')
    expect(form.phoneCountryCode).toBe('+52')
    expect(form.country).toBe('MX')
  })

  it('falls back to fiscalPostalCode when the address omits postalCode', () => {
    const legacy = {
      ...certificate,
      fiscalPostalCode: 43200,
      address: { ...certificate.address, postalCode: undefined, city: null },
    }
    const form = csfToFormPatch(parseCsfImport(legacy))

    expect(form.fiscalPostalCode).toBe('43200')
    expect(form.postalCode).toBe('43200')
    expect(form.city).toBe('ZAPOPAN')
  })
})
