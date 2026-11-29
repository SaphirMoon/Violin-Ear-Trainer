/** Cents for display: one decimal under 10, whole numbers above, Vietnamese decimal comma. */
export function formatCents(value: number): string {
  const abs = Math.abs(value)
  return abs < 10
    ? abs.toLocaleString('vi-VN', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
    : Math.round(abs).toString()
}

export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`
}

export function formatShortDate(ms: number): string {
  return new Date(ms).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })
}
