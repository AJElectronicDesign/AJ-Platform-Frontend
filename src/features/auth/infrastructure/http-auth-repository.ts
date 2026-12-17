import type { LoginCredentials } from '@/features/auth/domain/entities/login-credentials'
import type { AuthUser } from '@/features/auth/domain/entities/user'
import { AuthError } from '@/features/auth/domain/errors/auth-error'
import type {
  AuthRepository,
  AuthSession,
} from '@/features/auth/domain/repositories/auth-repository'
import { accessToken } from '@/shared/infrastructure/http/access-token'
import { ApiError } from '@/shared/infrastructure/http/api-error'
import { httpRequest } from '@/shared/infrastructure/http/http-client'
import { refreshSession } from '@/shared/infrastructure/http/session-refresh'
import { authSession } from '@/features/auth/infrastructure/auth-session'
import { toAuthError } from '@/features/auth/infrastructure/map-auth-error'
import { parseAuthUser } from '@/features/auth/infrastructure/parse-auth-user'

interface LoginResponse {
  accessToken?: unknown
  expiresIn?: unknown
  user?: unknown
}

interface CurrentUserResponse {
  user?: unknown
}

export class HttpAuthRepository implements AuthRepository {
  hasSession(): boolean {
    return authSession.hasSession()
  }

  sessionExpiresAt(): number | null {
    return authSession.sessionExpiresAt()
  }

  clearLocalSession(): void {
    authSession.clearLocalSession()
  }

  expireLocalSession(): void {
    authSession.expireLocalSession()
  }

  subscribe(listener: () => void): () => void {
    return authSession.subscribe(listener)
  }

  async login(credentials: LoginCredentials): Promise<AuthSession> {
    try {
      const data = await httpRequest<LoginResponse>('/auth/login', {
        method: 'POST',
        body: {
          email: credentials.email,
          password: credentials.password,
        },
        auth: false,
        handleUnauthorized: false,
      })

      if (typeof data?.accessToken !== 'string' || data.accessToken.length === 0) {
        throw new AuthError(
          'unknown',
          'Login response did not include an access token.',
        )
      }

      if (
        typeof data.expiresIn !== 'number' ||
        !Number.isFinite(data.expiresIn) ||
        data.expiresIn <= 0
      ) {
        throw new AuthError('unknown', 'Login response did not include expiresIn.')
      }

      const user = parseAuthUser(data.user)
      const expiresIn = data.expiresIn

      accessToken.save(data.accessToken, expiresIn)

      return {
        accessToken: data.accessToken,
        expiresIn,
        user,
      }
    } catch (error) {
      throw toAuthError(error)
    }
  }

  async currentUser(): Promise<AuthUser | null> {
    if (!accessToken.read()) {
      // Reload or new tab: the access token is gone from sessionStorage, but
      // the refresh cookie may still be valid.
      const refreshed = await refreshSession(null)

      if (refreshed.status === 'rejected') {
        return null
      }

      if (refreshed.status === 'unavailable') {
        throw toAuthError(refreshed.error)
      }
    }

    try {
      const data = await httpRequest<CurrentUserResponse>('/auth/me', {
        handleUnauthorized: false,
      })

      return parseAuthUser(data?.user)
    } catch (error) {
      // 401 (UNAUTHORIZED, TOKEN_INVALID, TOKEN_EXPIRED, TOKEN_REVOKED) clears
      // the token and returns null so the session ends. 403 FORBIDDEN keeps
      // the token. Network failures and 5xx throw so the UI can offer a retry
      // instead of treating the user as logged out.
      if (error instanceof ApiError && error.status === 401) {
        accessToken.clear()
        return null
      }

      throw toAuthError(error)
    }
  }

  async logout(): Promise<void> {
    try {
      // Always call logout so the API revokes the refresh cookie, even when
      // the access token already expired. The Bearer token is sent when present.
      await httpRequest('/auth/logout', {
        method: 'POST',
        auth: Boolean(accessToken.read()),
        credentials: 'include',
        handleUnauthorized: false,
      })
    } catch (error) {
      if (!(error instanceof ApiError)) {
        console.error('Logout request failed:', error)
      }
    } finally {
      accessToken.clear()
    }
  }
}
