import type { Tier } from '../training/sessionPlan'

/**
 * Route table for the app shell. Navigation is hash-based (`#/tuner`) so the app
 * works from any static host and offline without server-side rewrites.
 */
export type RouteGroup = 'today' | 'practice' | 'tools' | 'you' | 'hidden'

export interface RouteInfo {
  id: string
  /** Short name used in navigation. */
  title: string
  /** Page heading. */
  heading: string
  summary: string
  group: RouteGroup
  tier?: Tier
}

export const ROUTES = [
  {
    id: 'home',
    title: 'Hôm nay',
    heading: 'Buổi tập hôm nay',
    summary: '13 phút, đủ bốn tầng, từ nghe hai âm đến tự nghe tiếng đàn của bạn.',
    group: 'today',
  },
  {
    id: 'assess',
    title: 'Đo ngưỡng',
    heading: 'Đo ngưỡng',
    summary: 'Biết tai bạn đang phân biệt được bao nhiêu cent, để đo lại sau vài tuần.',
    group: 'practice',
  },
  {
    id: 'discrim',
    title: 'Phân biệt',
    heading: 'Phân biệt',
    summary: 'Hai âm liên tiếp: âm thứ hai cao hơn hay thấp hơn.',
    group: 'practice',
    tier: 1,
  },
  {
    id: 'inton',
    title: 'Nghe phô',
    heading: 'Nghe phô',
    summary: 'Một nốt đè lên âm nền: non, đúng hay già.',
    group: 'practice',
    tier: 2,
  },
  {
    id: 'ident',
    title: 'Nhận diện',
    heading: 'Nhận diện',
    summary: 'Nghe chủ âm rồi đoán nốt vừa phát là bậc mấy trong giọng.',
    group: 'practice',
    tier: 3,
  },
  {
    id: 'play',
    title: 'Tự nghe',
    heading: 'Tự nghe',
    summary: 'Kéo một nốt, tự chấm non, đúng hay già rồi mới xem micro đo được gì.',
    group: 'practice',
    tier: 4,
  },
  {
    id: 'scales',
    title: 'Chạy gam',
    heading: 'Chạy gam',
    summary:
      'Gam và rải hợp âm hai quãng 8 từ Sol, La, Si, Đô, Rê: xem bản nhạc, nghe mẫu, kéo cùng hoặc tự kéo rồi xem từng nốt.',
    group: 'tools',
  },
  {
    id: 'pieces',
    title: 'Bài riêng',
    heading: 'Bài riêng',
    summary:
      'Gõ nốt hoặc nhập file MusicXML của một bài, rồi nghe mẫu, kéo cùng hoặc tự kéo để biết nốt nào phô.',
    group: 'tools',
  },
  {
    id: 'listen',
    title: 'Nghe bản nhạc',
    heading: 'Nghe bản nhạc',
    summary:
      'Mở file MusicXML, kể cả bản piano hai tay hay có nhiều bè, rồi nghe cả bài ở tempo bạn chọn.',
    group: 'tools',
  },
  {
    id: 'tuner',
    title: 'Tuner',
    heading: 'Tuner',
    summary: 'Kim cent và âm nền để tập gam chậm mỗi ngày.',
    group: 'tools',
  },
  {
    id: 'progress',
    title: 'Tiến bộ',
    heading: 'Tiến bộ',
    summary: 'Ngưỡng theo thời gian, độ chính xác theo quãng, độ khớp khi tự chấm, chuỗi ngày tập.',
    group: 'you',
  },
  {
    id: 'settings',
    title: 'Cài đặt',
    heading: 'Cài đặt',
    summary: 'A4, cách gọi tên nốt, ngưỡng "đúng", độ trễ tai nghe và sao lưu dữ liệu.',
    group: 'you',
  },
  {
    id: 'dev',
    title: 'Phòng thử âm',
    heading: 'Phòng thử âm',
    summary: 'Nghe thử các âm sắc, cặp âm và âm nền.',
    group: 'tools',
  },
] as const satisfies readonly RouteInfo[]

export type RouteId = (typeof ROUTES)[number]['id']

export const DEFAULT_ROUTE: RouteId = 'home'

const ROUTE_IDS = new Set<string>(ROUTES.map((r) => r.id))

function isRouteId(value: string): value is RouteId {
  return ROUTE_IDS.has(value)
}

/** `#/tuner?x=1` → `'tuner'`. Empty or unknown hashes fall back to the home route. */
export function parseHash(hash: string): RouteId {
  const path = hash.replace(/^#/, '').replace(/^\/+/, '').split(/[?/]/)[0] ?? ''
  return isRouteId(path) ? path : DEFAULT_ROUTE
}

export function hrefFor(id: RouteId): string {
  return id === DEFAULT_ROUTE ? '#/' : `#/${id}`
}

export function routeInfo(id: RouteId): RouteInfo {
  // ROUTES contains every RouteId by construction.
  return ROUTES.find((r) => r.id === id)!
}

/** Accessible link name: tiers read as "Tầng 2: Nghe phô". */
export function navLabel(route: RouteInfo): string {
  return route.tier ? `Tầng ${route.tier}: ${route.title}` : route.title
}

export function routesInGroup(group: RouteGroup): RouteInfo[] {
  return ROUTES.filter((r) => r.group === group)
}

export const TIER_ROUTES: readonly RouteInfo[] = ROUTES.filter((r) => 'tier' in r)
