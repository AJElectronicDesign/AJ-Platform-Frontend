import { ApiConfigError } from './api-error'

const API_PREFIX = '/api/v1'

/**
 * Values of `VITE_API_URL` that mean "the API is on the same origin as the app"
 * (CloudFront serves the frontend at `/` and the API at `/api/*`).
 */
const SAME_ORIGIN_VALUES = new Set(['/', '/api', '/api/v1'])

/**
 * Backend origin from `VITE_API_URL`, without a trailing slash or `/api/v1`.
 * The client always calls `${origin}/api/v1/...`.
 * `/`, `/api` and `/api/v1` return an empty origin, so requests stay relative
 * (`/api/v1/...`) and go to the same origin.
 */
export function getApiOrigin(): string {
  const raw = import.meta.env.VITE_API_URL?.trim() ?? ''

  if (!raw) {
    throw new ApiConfigError(
      'VITE_API_URL is not set. Point it at the backend origin.',
    )
  }

  const trimmed = raw.replace(/\/+$/, '')

  if (trimmed === '' || SAME_ORIGIN_VALUES.has(trimmed)) {
    return ''
  }

  return trimmed.replace(/\/api\/v1$/i, '')
}

export function buildApiUrl(path: string, origin = getApiOrigin()): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  const suffix =
    normalized === API_PREFIX || normalized.startsWith(`${API_PREFIX}/`)
      ? normalized
      : `${API_PREFIX}${normalized}`

  return `${origin}${suffix}`
}
