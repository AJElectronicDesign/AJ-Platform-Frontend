import { describe, expect, it } from 'vitest'
import { DEFAULT_BASE_PATH, resolveBasePath } from './base-path.mjs'

describe('resolveBasePath', () => {
  it.each([undefined, null, '', '   '])(
    'keeps the GitHub Pages base when VITE_BASE_PATH is %s',
    (value) => {
      expect(resolveBasePath(value)).toBe('/AJ-Platform-Frontend/')
      expect(DEFAULT_BASE_PATH).toBe('/AJ-Platform-Frontend/')
    },
  )

  it('serves from the root when VITE_BASE_PATH is /', () => {
    expect(resolveBasePath('/')).toBe('/')
  })

  it.each([
    ['app', '/app/'],
    ['/app', '/app/'],
    ['app/', '/app/'],
    [' /AJ-Platform-Frontend/ ', '/AJ-Platform-Frontend/'],
  ])('normalizes %s to %s', (value, expected) => {
    expect(resolveBasePath(value)).toBe(expected)
  })

  it('rejects a full URL', () => {
    expect(() => resolveBasePath('https://example.com/')).toThrow(/not a URL/)
  })
})
