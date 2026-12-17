import { accessToken } from './access-token'
import { ApiError, ApiErrorCode } from './api-error'
import { buildApiUrl } from './api-config'

export type RefreshResult =
  | { status: 'refreshed'; token: string }
  /** The API rejected the refresh cookie (missing, expired, revoked, reused). */
  | { status: 'rejected' }
  /** Network failure, 5xx, or an invalid response. The session is not known to be over. */
  | { status: 'unavailable'; error: ApiError }

type Refresher = () => Promise<RefreshResult>

let refresher: Refresher | null = null
let inFlight: Promise<RefreshResult> | null = null

const LOCK_NAME = 'aj.platform.auth.refresh'

/**
 * Lets the dev-only mock auth replace the network refresh. Pass null to restore
 * the HTTP refresh.
 */
export function setSessionRefresher(next: Refresher | null): void {
  refresher = next
}

async function requestRefresh(): Promise<RefreshResult> {
  let response: Response
  try {
    response = await fetch(buildApiUrl('/auth/refresh'), {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Network request failed'
    return {
      status: 'unavailable',
      error: new ApiError(0, message, ApiErrorCode.network),
    }
  }

  if (response.status === 401 || response.status === 403) {
    return { status: 'rejected' }
  }

  if (!response.ok) {
    return {
      status: 'unavailable',
      error: new ApiError(
        response.status,
        'Session refresh failed',
        ApiErrorCode.unknown,
      ),
    }
  }

  let payload: unknown
  try {
    payload = (await response.json()) as unknown
  } catch {
    payload = undefined
  }

  const record =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {}
  const token = record.accessToken
  const expiresIn = record.expiresIn

  if (typeof token !== 'string' || token.length === 0) {
    return {
      status: 'unavailable',
      error: new ApiError(
        response.status,
        'Refresh response did not include an access token.',
        ApiErrorCode.unknown,
      ),
    }
  }

  const seconds =
    typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0
      ? expiresIn
      : undefined

  accessToken.save(token, seconds)
  return { status: 'refreshed', token }
}

/**
 * Inside the cross-tab lock: if this tab already holds a newer access token
 * than the one that failed, another refresh already succeeded. Reuse it.
 */
async function refreshWithLock(
  staleToken: string | null,
): Promise<RefreshResult> {
  const current = accessToken.read()
  if (current && current !== staleToken) {
    return { status: 'refreshed', token: current }
  }
  return requestRefresh()
}

async function runRefresh(staleToken: string | null): Promise<RefreshResult> {
  const locks =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { locks?: LockManager }).locks
      : undefined

  if (locks && typeof locks.request === 'function') {
    return locks.request(LOCK_NAME, () => refreshWithLock(staleToken))
  }

  return refreshWithLock(staleToken)
}

/**
 * Renews the access token with the refresh cookie.
 *
 * Only one refresh runs at a time per tab: concurrent 401s share the same
 * promise, so the rotated cookie is not sent twice (which the API treats as
 * reuse). Across tabs, the Web Locks API serializes refreshes.
 *
 * `staleToken` is the access token that failed, or null when there was none.
 */
export function refreshSession(
  staleToken: string | null = null,
): Promise<RefreshResult> {
  if (inFlight) {
    return inFlight
  }

  const run = refresher ?? (() => runRefresh(staleToken))
  inFlight = run().finally(() => {
    inFlight = null
  })
  return inFlight
}
