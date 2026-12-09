export type CssUnit =
  | 'px' | 'rem' | 'em' | '%' | 'vw' | 'vh' | 'vmin' | 'vmax'
  | 'pt' | 'pc' | 'in' | 'cm' | 'mm' | 'Q'

export interface CssUnitContext {
  rootFontSizePx: number
  elementFontSizePx: number
  percentReferencePx: number | null
  viewportWidthPx: number | null
  viewportHeightPx: number | null
}

export const cssUnits: Array<{ value: CssUnit; label: string; group: string }> = [
  { value: 'px', label: 'px · Figma default', group: 'Common web units' },
  { value: 'rem', label: 'rem · root font size', group: 'Common web units' },
  { value: 'em', label: 'em · element font size', group: 'Common web units' },
  { value: '%', label: '% · reference size', group: 'Common web units' },
  { value: 'vw', label: 'vw · viewport width', group: 'Viewport units' },
  { value: 'vh', label: 'vh · viewport height', group: 'Viewport units' },
  { value: 'vmin', label: 'vmin · smaller viewport side', group: 'Viewport units' },
  { value: 'vmax', label: 'vmax · larger viewport side', group: 'Viewport units' },
  { value: 'pt', label: 'pt · points', group: 'Physical units' },
  { value: 'pc', label: 'pc · picas', group: 'Physical units' },
  { value: 'in', label: 'in · inches', group: 'Physical units' },
  { value: 'cm', label: 'cm · centimeters', group: 'Physical units' },
  { value: 'mm', label: 'mm · millimeters', group: 'Physical units' },
  { value: 'Q', label: 'Q · quarter millimeters', group: 'Physical units' },
]

function pixelsPerUnit(unit: CssUnit, context: CssUnitContext): number | null {
  switch (unit) {
    case 'px': return 1
    case 'rem': return context.rootFontSizePx
    case 'em': return context.elementFontSizePx
    case '%': return context.percentReferencePx === null ? null : context.percentReferencePx / 100
    case 'vw': return context.viewportWidthPx === null ? null : context.viewportWidthPx / 100
    case 'vh': return context.viewportHeightPx === null ? null : context.viewportHeightPx / 100
    case 'vmin':
      return context.viewportWidthPx === null || context.viewportHeightPx === null
        ? null
        : Math.min(context.viewportWidthPx, context.viewportHeightPx) / 100
    case 'vmax':
      return context.viewportWidthPx === null || context.viewportHeightPx === null
        ? null
        : Math.max(context.viewportWidthPx, context.viewportHeightPx) / 100
    case 'in': return 96
    case 'cm': return 96 / 2.54
    case 'mm': return 96 / 25.4
    case 'Q': return 96 / 101.6
    case 'pt': return 96 / 72
    case 'pc': return 16
  }
}

export function convertCssUnit(value: number, from: CssUnit, to: CssUnit, context: CssUnitContext): number | null {
  const fromFactor = pixelsPerUnit(from, context)
  const toFactor = pixelsPerUnit(to, context)
  if (fromFactor === null || toFactor === null || toFactor === 0) return null

  const result = value * fromFactor / toFactor
  return Number(result.toFixed(6))
}
