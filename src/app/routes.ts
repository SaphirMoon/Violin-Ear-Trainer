/**
 * Route table for the app shell. Navigation is hash-based (`#/tuner`) so the app
 * works from any static host and offline without server-side rewrites.
 */
export const ROUTES = [
  {
    id: 'home',
    title: 'Trang chủ',
    summary: 'Buổi tập hôm nay (10–15 phút, đủ 4 tầng) sẽ nằm ở đây.',
    milestone: 'M12',
  },
  {
    id: 'assess',
    title: 'Đo ngưỡng',
    summary: 'Bài đo 2AFC thích nghi để biết ngưỡng phân biệt cao độ (cent) của bạn.',
    milestone: 'M5',
  },
  {
    id: 'discrim',
    title: 'Tầng 1 · Phân biệt',
    summary: 'Hai âm liên tiếp: âm 2 cao hơn hay thấp hơn, giống hay khác.',
    milestone: 'M6',
  },
  {
    id: 'inton',
    title: 'Tầng 2 · Nghe phô',
    summary: 'Nốt đè lên drone: Non, Đúng hay Già.',
    milestone: 'M7',
  },
  {
    id: 'ident',
    title: 'Tầng 3 · Nhận diện',
    summary: 'Nghe chủ âm rồi đoán bậc của nốt trong giọng.',
    milestone: 'M10',
  },
  {
    id: 'play',
    title: 'Tầng 4 · Tự nghe',
    summary: 'Kéo một nốt, tự chấm Non/Đúng/Già rồi mới xem số cent thật.',
    milestone: 'M9',
  },
  {
    id: 'tuner',
    title: 'Tuner',
    summary: 'Tuner thời gian thực kèm drone để tập gam chậm.',
    milestone: 'M8',
  },
  {
    id: 'progress',
    title: 'Tiến bộ',
    summary: 'Ngưỡng theo thời gian, % đúng theo quãng, độ khớp tự đánh giá, chuỗi ngày tập.',
    milestone: 'M12',
  },
  {
    id: 'settings',
    title: 'Cài đặt',
    summary: 'A4, hệ thống âm, tên nốt, ngưỡng "Đúng", độ trễ tai nghe, sao lưu dữ liệu.',
    milestone: 'M4',
  },
] as const

export type RouteId = (typeof ROUTES)[number]['id']
export type RouteInfo = (typeof ROUTES)[number]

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
