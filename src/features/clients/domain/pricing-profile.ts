/** Same defaults the API returns when the client has no saved profile. */
export function defaultPricingProfile(clientId = ''): PricingProfile {
  return {
    clientId,
    persisted: false,
    updatedAt: null,
    ivaFactor: '1.1600',
    isrFactor: '1.3200',
    dhlUsd: '0.00',
    ajComponentsCash: '1.0000',
    ajComponents30: '1.1000',
    ajComponents60: '1.1500',
    ajComponents90: '1.2000',
    ajComponents120: '1.2500',
    ajDigikey: '1.1800',
    ajPcb: '3.3500',
    ajAssembly: '1.4000',
    releaseFactor: '0.1900',
  }
}

export interface PricingProfile {
  clientId: string
  persisted: boolean
  updatedAt: string | null
  ivaFactor: string
  isrFactor: string
  dhlUsd: string
  ajComponentsCash: string
  ajComponents30: string
  ajComponents60: string
  ajComponents90: string
  ajComponents120: string
  ajDigikey: string
  ajPcb: string
  ajAssembly: string
  releaseFactor: string
}
