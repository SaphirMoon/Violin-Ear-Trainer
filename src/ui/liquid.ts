/** Chromium is the only engine that renders SVG filters inside backdrop-filter. */
export function supportsLiquidGlass(nav: Navigator = navigator): boolean {
  const brands = (nav as Navigator & { userAgentData?: { brands?: { brand: string }[] } })
    .userAgentData?.brands
  return !!brands?.some((b) => b.brand === 'Chromium')
}
