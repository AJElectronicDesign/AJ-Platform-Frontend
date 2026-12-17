import { accessToken } from './access-token'
import {
  ApiError,
  ApiErrorCode,
  endsAuthenticatedSession,
  type ApiErrorDetail,
} from './api-error'
import { buildApiUrl } from './api-config'
import { notifyUnauthorized } from './unauthorized'
import { refreshSession } from './session-refresh'

export interface HttpRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: HeadersInit
  signal?: AbortSignal
  /**
   * Attach the stored Bearer token. Defaults to true.
   * When auth is required and the token is missing or expired, the request is
   * not sent.
   */
  auth?: boolean
  /**
   * On a session-ending 401, clear the token and redirect to /login.
   * Login and the initial `/auth/me` check pass false.
   */
  handleUnauthorized?: boolean
  /**
   * `blob` returns the raw success body (authenticated logo download).
   * Errors still use the JSON envelope. Defaults to JSON.
   */
  responseType?: 'json' | 'blob'
  /** Send cookies. Defaults to 'include' for the auth endpoints, 'same-origin' otherwise. */
  credentials?: RequestCredentials
}

const AUTH_COOKIE_PATHS = new Set(['/auth/login', '/auth/refresh', '/auth/logout'])

function normalizePath(path: string): string {
  const normalized = path.startsWith('/') ? path : '/' + path
  return normalized.replace(/^\/api\/v1/, '').replace(/\?.*$/, '')
}

function isAuthCookiePath(path: string): boolean {
  return AUTH_COOKIE_PATHS.has(normalizePath(path))
}

async function sendRequest(
  path: string,
  method: string,
  options: HttpRequestOptions,
  token: string | null,
  isFormData: boolean,
): Promise<Response> {
  const headers = new Headers(options.headers)

  if (!headers.has('Accept')) {
    headers.set(
      'Accept',
      options.responseType === 'blob' ? 'image/png, image/jpeg, image/webp' : 'application/json',
    )
  }

  if (token) {
    headers.set('Authorization', 'Bearer ' + token)
  }

  // The browser sets the multipart boundary. Forcing application/json would
  // break logo upload, and JSON.stringify would turn the file into {}.
  if (options.body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  try {
    return await fetch(buildApiUrl(path), {
      method,
      headers,
      credentials:
        options.credentials ?? (isAuthCookiePath(path) ? 'include' : 'same-origin'),
      body:
        options.body === undefined
          ? undefined
          : isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }

    const message = error instanceof Error ? error.message : 'Network request failed'
    throw new ApiError(0, message, ApiErrorCode.network)
  }
}

export async function httpRequest<T>(
  path: string,
  options: HttpRequestOptions = {},
): Promise<T> {
  const method = options.method ?? 'GET'
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData

  const requiresAuth = options.auth !== false
  const canRefresh = requiresAuth && !isAuthCookiePath(path)
  let token = requiresAuth ? accessToken.read() : null

  // The access token expired locally or this tab has none (reload, new tab).
  // Try the refresh cookie before giving up on the session.
  if (requiresAuth && !token && canRefresh) {
    const refreshed = await refreshSession(null)

    if (refreshed.status === 'refreshed') {
      token = refreshed.token
    } else if (refreshed.status === 'unavailable') {
      throw refreshed.error
    }
  }

  if (requiresAuth && !token) {
    if (options.handleUnauthorized !== false) {
      notifyUnauthorized()
    }

    throw new ApiError(401, 'Authentication required', ApiErrorCode.unauthorized)
  }

  let response = await sendRequest(path, method, options, token, isFormData)

  if (response.ok) {
    if (options.responseType === 'blob') {
      return (await response.blob()) as T
    }

    return (await readSuccessBody(response)) as T
  }

  let apiError = await readError(response)
  const sessionOver = () => endsAuthenticatedSession(apiError, Boolean(token))
  let endsSession = options.handleUnauthorized !== false && sessionOver()

  if (canRefresh && sessionOver()) {
    const current = accessToken.read()
    let retryToken: string | null = null

    if (current && current !== token) {
      // Another request already renewed the session.
      retryToken = current
    } else {
      const refreshed = await refreshSession(token)

      if (refreshed.status === 'refreshed') {
        retryToken = refreshed.token
      } else if (refreshed.status === 'unavailable') {
        // Keep the session on a transient failure; the caller can retry.
        throw refreshed.error
      }
    }

    if (retryToken) {
      response = await sendRequest(path, method, options, retryToken, isFormData)

      if (response.ok) {
        if (options.responseType === 'blob') {
          return (await response.blob()) as T
        }

        return (await readSuccessBody(response)) as T
      }

      apiError = await readError(response)
      endsSession =
        options.handleUnauthorized !== false && endsAuthenticatedSession(apiError, true)
    }
  }

  if (endsSession) {
    accessToken.clear()
    notifyUnauthorized()
  }

  throw apiError
}

async function readSuccessBody(response: Response): Promise<unknown> {
  // Logout is 204 with an empty body. Never run it through JSON.parse.
  if (response.status === 204) {
    return undefined
  }

  const text = await response.text()

  if (!text) {
    return undefined
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new ApiError(
      response.status,
      'The server returned an invalid response.',
      ApiErrorCode.unknown,
    )
  }
}

async function readError(response: Response): Promise<ApiError> {
  const fallback = response.statusText || 'Request failed'
  let payload: unknown

  try {
    const text = await response.text()
    payload = text ? (JSON.parse(text) as unknown) : undefined
  } catch {
    payload = undefined
  }

  return errorFromPayload(response.status, payload, fallback)
}

function errorFromPayload(status: number, payload: unknown, fallback: string): ApiError {
  const envelope = readErrorEnvelope(payload)

  if (!envelope) {
    return new ApiError(status, fallback || 'Request failed', ApiErrorCode.unknown)
  }

  return new ApiError(
    status,
    envelope.message || fallback || 'Request failed',
    envelope.code,
    envelope.details,
  )
}

function readErrorEnvelope(
  payload: unknown,
): { code: string; message: string; details: ApiErrorDetail[] } | null {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) {
    return null
  }

  const error = (payload as { error?: unknown }).error

  if (!error || typeof error !== 'object') {
    return null
  }

  const record = error as Record<string, unknown>
  const code = typeof record.code === 'string' && record.code.trim() ? record.code : ApiErrorCode.unknown
  const message = typeof record.message === 'string' ? record.message.trim() : ''

  return {
    code,
    message,
    details: readDetails(record.details),
  }
}

function readDetails(value: unknown): ApiErrorDetail[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') {
      return []
    }

    const record = item as Record<string, unknown>

    if (typeof record.path !== 'string' || typeof record.message !== 'string') {
      return []
    }

    const detail: ApiErrorDetail = { path: record.path, message: record.message }

    if (typeof record.code === 'string' && record.code.trim()) {
      detail.code = record.code
    }

    return [detail]
  })
}
