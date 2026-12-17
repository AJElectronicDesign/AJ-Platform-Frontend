/** Base path GitHub Pages uses for this project site. */
export const DEFAULT_BASE_PATH = '/AJ-Platform-Frontend/'

/**
 * Normalizes `VITE_BASE_PATH` into a Vite `base` value.
 * Unset or blank keeps the GitHub Pages path. `/` serves the app from the root
 * (S3 + CloudFront). Any other path gets a leading and a trailing slash.
 *
 * @param {string | undefined | null} value
 * @returns {string}
 */
export function resolveBasePath(value) {
  const trimmed = (value ?? '').trim()

  if (!trimmed) {
    return DEFAULT_BASE_PATH
  }

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    throw new Error('VITE_BASE_PATH must be a path such as / or /AJ-Platform-Frontend/, not a URL.')
  }

  const withLeading = trimmed.startsWith('/') ? trimmed : '/' + trimmed
  return withLeading.endsWith('/') ? withLeading : withLeading + '/'
}
