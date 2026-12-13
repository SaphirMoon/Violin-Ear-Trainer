import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ROUTE,
  ROUTES,
  TIER_ROUTES,
  hrefFor,
  navLabel,
  parseHash,
  routeInfo,
  routesInGroup,
} from './routes'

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

describe('route metadata', () => {
  it('returns metadata for a route', () => {
    expect(routeInfo('inton').heading).toBe('Nghe phô')
  })

  it('has unique ids', () => {
    expect(new Set(ROUTES.map((r) => r.id)).size).toBe(ROUTES.length)
  })

  it('labels tiers with their number', () => {
    expect(navLabel(routeInfo('inton'))).toBe('Tầng 2: Nghe phô')
    expect(navLabel(routeInfo('tuner'))).toBe('Tuner')
  })

  it('lists the four tiers in order', () => {
    expect(TIER_ROUTES.map((r) => r.tier)).toEqual([1, 2, 3, 4])
  })

  it('groups routes', () => {
    expect(routesInGroup('you').map((r) => r.id)).toEqual(['progress', 'settings'])
    expect(routesInGroup('practice')[0]?.id).toBe('assess')
    // FR-SC-10: Chạy gam is a separate practice tool, not a tier of the daily session.
    expect(routesInGroup('tools').map((r) => r.id)).toEqual([
      'scales',
      'pieces',
      'listen',
      'tuner',
      'dev',
    ])
    expect(navLabel(routeInfo('scales'))).toBe('Chạy gam')
  })
})
