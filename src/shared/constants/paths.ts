export const paths = {
  home: '/',
  whoWeAre: '/who-we-are',
  whatWeDo: '/what-we-do',
  ourWork: '/our-work',
  login: '/login',
  contact: '/#contact',
  app: '/app',
  appClients: '/app/clientes',
  appClientNew: '/app/clientes/nuevo',
  appQuotations: '/app/cotizaciones',
  appQuoteNew: '/app/cotizaciones/nueva',
  appDeliveryOrders: '/app/ordenes-de-entrega',
  appReceivables: '/app/cuentas-por-cobrar',
  myAj: '/app',
} as const

export const myAjHref = paths.myAj

export function appClientPath(id: string): string {
  return `/app/clientes/${encodeURIComponent(id)}`
}

export function appClientEditPath(id: string): string {
  return `/app/clientes/${encodeURIComponent(id)}/editar`
}

export function appQuotePath(id: string): string {
  return `/app/cotizaciones/${encodeURIComponent(id)}`
}

export function appQuoteEditPath(id: string): string {
  return `/app/cotizaciones/${encodeURIComponent(id)}/editar`
}

export function appQuotePreviewPath(id: string): string {
  return `/app/cotizaciones/${encodeURIComponent(id)}/vista-previa`
}

export function appQuotesForClient(clientId: string): string {
  return `/app/cotizaciones?clientId=${encodeURIComponent(clientId)}`
}

export function appQuoteNewForClient(clientId: string): string {
  return `/app/cotizaciones/nueva?clientId=${encodeURIComponent(clientId)}`
}

export function appDeliveryOrderPath(id: string): string {
  return `/app/ordenes-de-entrega/${encodeURIComponent(id)}`
}

export function appDeliveryOrderNewPath(clientId?: string): string {
  const base = '/app/ordenes-de-entrega/nueva'
  return clientId ? `${base}?clientId=${encodeURIComponent(clientId)}` : base
}

export function appDeliveryOrderEditPath(id: string): string {
  return `/app/ordenes-de-entrega/${encodeURIComponent(id)}/editar`
}

export function appRegisterDeliveryPath(id: string): string {
  return `/app/ordenes-de-entrega/${encodeURIComponent(id)}/registrar-entrega`
}

export function appDeliveryCertificatePath(orderId: string, deliveryId: string): string {
  return `/app/ordenes-de-entrega/${encodeURIComponent(orderId)}/certificados/${encodeURIComponent(deliveryId)}`
}

export function appDeliveryCertificateNewPath(orderId: string): string {
  return `/app/ordenes-de-entrega/${encodeURIComponent(orderId)}/certificados/nuevo`
}

export function appDeliveryCertificateEditPath(orderId: string, certificateId: string): string {
  return `/app/ordenes-de-entrega/${encodeURIComponent(orderId)}/certificados/${encodeURIComponent(certificateId)}/editar`
}

export function appDeliveryCertificatePreviewPath(orderId: string, certificateId: string): string {
  return `/app/ordenes-de-entrega/${encodeURIComponent(orderId)}/certificados/${encodeURIComponent(certificateId)}/vista-previa`
}

export function appReceivablesFiltered(status: 'all' | 'pending' | 'paid' | 'overdue'): string {
  return status === 'all' ? '/app/cuentas-por-cobrar' : `/app/cuentas-por-cobrar?estado=${status}`
}

export const whoWeAreHash = {
  purposeValues: 'purpose-values',
  people: 'people',
  leaders: 'leaders',
} as const

export const whatWeDoHash = {
  services: 'services',
  industries: 'industries',
  process: 'process',
} as const

export const ourWorkHash = {
  clients: 'clients',
  technologies: 'technologies',
  industries: 'industries',
} as const
