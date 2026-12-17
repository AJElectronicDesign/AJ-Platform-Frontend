import { afterEach, describe, expect, it, vi } from 'vitest'
import { accessToken } from '@/shared/infrastructure/http/access-token'
import { httpRequest } from '@/shared/infrastructure/http/http-client'
import { refreshSession } from '@/shared/infrastructure/http/session-refresh'
import {
  resetUnauthorizedHandling,
  setUnauthorizedHandler,
} from '@/shared/infrastructure/http/unauthorized'
import { HttpAuthRepository } from '@/features/auth/infrastructure/http-auth-repository'

type Call = { url: string; init: RequestInit | undefined }

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function unauthorized(code = 'TOKEN_EXPIRED'): Response {
  return json(
    {
      error: { code, message: 'Access token is no longer valid', details: [] },
    },
    401,
  )
}

function refreshed(token = 'new-token'): Response {
  return json({
    accessToken: token,
    expiresIn: 1800,
    user: { id: 'u1', email: 'ada@example.com', name: 'Ada', role: 'admin' },
  })
}

function pathOf(url: string): string {
  return new URL(url).pathname
}

/** Routes fetch calls by path. Records every call. */
function routeFetch(
  routes: Record<
    string,
    (call: Call, count: number) => Response | Promise<Response>
  >,
) {
  const calls: Call[] = []
  const counts: Record<string, number> = {}
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const path = pathOf(url)
    calls.push({ url, init })
    counts[path] = (counts[path] ?? 0) + 1
    const handler = routes[path]
    if (!handler) throw new Error('Unexpected request ' + path)
    return handler({ url, init }, counts[path])
  })
  vi.stubGlobal('fetch', mock)
  return { calls, counts, mock }
}

function bearer(call: Call): string | null {
  return new Headers(call.init?.headers).get('Authorization')
}

describe('session refresh', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    resetUnauthorizedHandling()
    accessToken.clear()
  })

  it('renews the session on a 401 and retries the original request once', async () => {
    accessToken.save('old-token', 1800)
    const { calls } = routeFetch({
      '/api/v1/clients': (call) =>
        bearer(call) === 'Bearer new-token'
          ? json({ items: [1] })
          : unauthorized(),
      '/api/v1/auth/refresh': () => refreshed(),
    })

    await expect(httpRequest<{ items: number[] }>('/clients')).resolves.toEqual(
      { items: [1] },
    )

    expect(calls.map((c) => pathOf(c.url))).toEqual([
      '/api/v1/clients',
      '/api/v1/auth/refresh',
      '/api/v1/clients',
    ])
    expect(calls[1]?.init?.credentials).toBe('include')
    expect(calls[1]?.init?.method).toBe('POST')
    expect(bearer(calls[2]!)).toBe('Bearer new-token')
    expect(accessToken.read()).toBe('new-token')
  })

  it('refreshes once when the access token expired locally, without sending the stale token', async () => {
    accessToken.save('stale', -1)
    const { calls } = routeFetch({
      '/api/v1/quotes': () => json({ ok: true }),
      '/api/v1/auth/refresh': () => refreshed(),
    })

    await expect(httpRequest('/quotes')).resolves.toEqual({ ok: true })
    expect(calls.map((c) => pathOf(c.url))).toEqual([
      '/api/v1/auth/refresh',
      '/api/v1/quotes',
    ])
    expect(bearer(calls[1]!)).toBe('Bearer new-token')
  })

  it('deduplicates concurrent 401s into a single refresh', async () => {
    accessToken.save('old-token', 1800)
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const { counts, calls } = routeFetch({
      '/api/v1/clients': (call) =>
        bearer(call) === 'Bearer new-token'
          ? json({ ok: 'clients' })
          : unauthorized(),
      '/api/v1/quotes': (call) =>
        bearer(call) === 'Bearer new-token'
          ? json({ ok: 'quotes' })
          : unauthorized(),
      '/api/v1/receivables': (call) =>
        bearer(call) === 'Bearer new-token'
          ? json({ ok: 'receivables' })
          : unauthorized(),
      '/api/v1/auth/refresh': async () => {
        await gate
        return refreshed()
      },
    })

    const pending = Promise.all([
      httpRequest('/clients'),
      httpRequest('/quotes'),
      httpRequest('/receivables'),
    ])
    await new Promise((resolve) => setTimeout(resolve, 10))
    release()

    await expect(pending).resolves.toEqual([
      { ok: 'clients' },
      { ok: 'quotes' },
      { ok: 'receivables' },
    ])
    expect(counts['/api/v1/auth/refresh']).toBe(1)
    expect(calls).toHaveLength(7)
  })

  it('ends the session and redirects when the refresh is rejected', async () => {
    accessToken.save('old-token', 1800)
    const onUnauthorized = vi.fn()
    const stop = setUnauthorizedHandler(onUnauthorized)
    const { counts } = routeFetch({
      '/api/v1/clients': () => unauthorized('TOKEN_REVOKED'),
      '/api/v1/auth/refresh': () => unauthorized('REFRESH_TOKEN_INVALID'),
    })

    await expect(httpRequest('/clients')).rejects.toMatchObject({
      status: 401,
      code: 'TOKEN_REVOKED',
    })
    expect(counts['/api/v1/auth/refresh']).toBe(1)
    expect(accessToken.read()).toBeNull()
    expect(onUnauthorized).toHaveBeenCalledOnce()
    stop()
  })

  it('does not refresh again when the retried request also returns 401', async () => {
    accessToken.save('old-token', 1800)
    const onUnauthorized = vi.fn()
    const stop = setUnauthorizedHandler(onUnauthorized)
    const { counts } = routeFetch({
      '/api/v1/clients': () => unauthorized(),
      '/api/v1/auth/refresh': () => refreshed(),
    })

    await expect(httpRequest('/clients')).rejects.toMatchObject({
      status: 401,
    })
    expect(counts['/api/v1/auth/refresh']).toBe(1)
    expect(counts['/api/v1/clients']).toBe(2)
    expect(onUnauthorized).toHaveBeenCalledOnce()
    stop()
  })

  it('keeps the session when the refresh fails because of the network', async () => {
    accessToken.save('old-token', 1800)
    const onUnauthorized = vi.fn()
    const stop = setUnauthorizedHandler(onUnauthorized)
    routeFetch({
      '/api/v1/clients': () => unauthorized(),
      '/api/v1/auth/refresh': () => {
        throw new TypeError('Failed to fetch')
      },
    })

    await expect(httpRequest('/clients')).rejects.toMatchObject({
      code: 'network',
    })
    expect(accessToken.read()).toBe('old-token')
    expect(onUnauthorized).not.toHaveBeenCalled()
    stop()
  })

  it('does not try to refresh login or logout failures', async () => {
    const { counts } = routeFetch({
      '/api/v1/auth/login': () =>
        json(
          {
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Invalid',
              details: [],
            },
          },
          401,
        ),
    })

    await expect(
      httpRequest('/auth/login', {
        method: 'POST',
        body: { email: 'a@b.c', password: 'x' },
        auth: false,
        handleUnauthorized: false,
      }),
    ).rejects.toMatchObject({ status: 401 })
    expect(counts['/api/v1/auth/refresh']).toBeUndefined()
  })

  it('sends credentials on login so the browser stores the refresh cookie', async () => {
    const repository = new HttpAuthRepository()
    const { calls } = routeFetch({
      '/api/v1/auth/login': () => refreshed('login-token'),
    })

    await repository.login({ email: 'ada@example.com', password: 'secret' })
    expect(calls[0]?.init?.credentials).toBe('include')
  })

  it('restores the session from the refresh cookie when this tab has no access token', async () => {
    const repository = new HttpAuthRepository()
    const { calls } = routeFetch({
      '/api/v1/auth/refresh': () => refreshed(),
      '/api/v1/auth/me': () =>
        json({
          user: {
            id: 'u1',
            email: 'ada@example.com',
            name: 'Ada',
            role: 'admin',
          },
        }),
    })

    await expect(repository.currentUser()).resolves.toMatchObject({ id: 'u1' })
    expect(calls.map((c) => pathOf(c.url))).toEqual([
      '/api/v1/auth/refresh',
      '/api/v1/auth/me',
    ])
  })

  it('returns null on restore when there is no access token and the refresh is rejected', async () => {
    const repository = new HttpAuthRepository()
    routeFetch({
      '/api/v1/auth/refresh': () => unauthorized('REFRESH_TOKEN_INVALID'),
    })

    await expect(repository.currentUser()).resolves.toBeNull()
  })

  it('calls logout with credentials, revoking the cookie even without an access token', async () => {
    const repository = new HttpAuthRepository()
    const { calls } = routeFetch({
      '/api/v1/auth/logout': () => new Response(null, { status: 204 }),
    })

    await repository.logout()

    expect(calls).toHaveLength(1)
    expect(calls[0]?.init?.method).toBe('POST')
    expect(calls[0]?.init?.credentials).toBe('include')
    expect(bearer(calls[0]!)).toBeNull()
  })

  it('sends the bearer token on logout when it is still available', async () => {
    accessToken.save('abc', 1800)
    const repository = new HttpAuthRepository()
    const { calls } = routeFetch({
      '/api/v1/auth/logout': () => new Response(null, { status: 204 }),
    })

    await repository.logout()

    expect(bearer(calls[0]!)).toBe('Bearer abc')
    expect(calls[0]?.init?.credentials).toBe('include')
    expect(accessToken.read()).toBeNull()
  })

  it('shares one refresh between direct callers', async () => {
    const { counts } = routeFetch({
      '/api/v1/auth/refresh': () => refreshed(),
    })

    const [a, b] = await Promise.all([
      refreshSession(null),
      refreshSession(null),
    ])
    expect(a).toEqual({ status: 'refreshed', token: 'new-token' })
    expect(b).toEqual(a)
    expect(counts['/api/v1/auth/refresh']).toBe(1)
  })
})
