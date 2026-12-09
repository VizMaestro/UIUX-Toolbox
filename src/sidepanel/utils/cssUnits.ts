export type CssUnit = 'px' | 'rem' | 'em'

export function convertCssUnit(value: number, from: CssUnit, to: CssUnit, baseFontSizePx: number): number {
  const pixels = from === 'px' ? value : value * baseFontSizePx
  const converted = to === 'px' ? pixels : pixels / baseFontSizePx
  return Number(converted.toFixed(6))
}
