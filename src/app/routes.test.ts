import { describe, expect, it } from 'vitest'
import { DEFAULT_ROUTE, ROUTES, hrefFor, parseHash, routeInfo } from './routes'

describe('parseHash', () => {
  it('maps empty hashes to the home route', () => {
    expect(parseHash('')).toBe('home')
    expect(parseHash('#')).toBe('home')
    expect(parseHash('#/')).toBe('home')
  })

  it('reads the first path segment', () => {
    expect(parseHash('#/tuner')).toBe('tuner')
    expect(parseHash('#tuner')).toBe('tuner')
    expect(parseHash('#/assess?timbre=sine')).toBe('assess')
    expect(parseHash('#/settings/backup')).toBe('settings')
  })

  it('falls back to home for unknown routes', () => {
    expect(parseHash('#/nope')).toBe(DEFAULT_ROUTE)
  })

  it('round-trips with hrefFor for every route', () => {
    for (const r of ROUTES) {
      expect(parseHash(hrefFor(r.id))).toBe(r.id)
    }
  })
})

describe('routeInfo', () => {
  it('returns metadata for a route', () => {
    expect(routeInfo('inton').title).toContain('Tầng 2')
  })

  it('has unique ids', () => {
    expect(new Set(ROUTES.map((r) => r.id)).size).toBe(ROUTES.length)
  })
})
