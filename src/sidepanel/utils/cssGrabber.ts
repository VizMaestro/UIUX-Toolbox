import type { PixelInspection, VisualStyles } from './pixelInspector'

type Declaration = { cssName: string; value: string }

export function getCssDeclarations(inspection: PixelInspection): Declaration[] {
  const styles = inspection.styles
  const declarations: Declaration[] = [
    { cssName: 'width', value: `${inspection.width}px` },
    { cssName: 'height', value: `${inspection.height}px` },
    { cssName: 'box-sizing', value: 'border-box' },
  ]

  addIfMeaningful(declarations, 'color', styles.color, styles.color !== 'rgba(0, 0, 0, 0)')
  addIfMeaningful(declarations, 'background-color', styles.backgroundColor, styles.backgroundColor !== 'rgba(0, 0, 0, 0)')
  addIfMeaningful(declarations, 'font-family', styles.fontFamily, inspection.hasText)
  addIfMeaningful(declarations, 'font-size', styles.fontSize, inspection.hasText)
  addIfMeaningful(declarations, 'font-weight', styles.fontWeight, inspection.hasText)
  addIfMeaningful(declarations, 'line-height', styles.lineHeight, inspection.hasText)
  addIfMeaningful(declarations, 'letter-spacing', styles.letterSpacing, styles.letterSpacing !== 'normal')
  addIfMeaningful(declarations, 'text-align', styles.textAlign, inspection.hasText)
  addIfMeaningful(declarations, 'text-decoration', styles.textDecoration, styles.textDecoration !== 'none')
  addIfMeaningful(declarations, 'opacity', styles.opacity, styles.opacity !== '1')

  const edges = ['top', 'right', 'bottom', 'left'] as const
  for (const edge of edges) {
    const cap = edge[0].toUpperCase() + edge.slice(1)
    const padding = styles[`padding${cap}` as keyof VisualStyles]
    const margin = styles[`margin${cap}` as keyof VisualStyles]
    if (padding !== '0px') declarations.push({ cssName: `padding-${edge}`, value: padding })
    if (margin !== '0px' && margin !== 'auto') declarations.push({ cssName: `margin-${edge}`, value: margin })

    const width = styles[`border${cap}Width` as keyof VisualStyles]
    const borderStyle = styles[`border${cap}Style` as keyof VisualStyles]
    const borderColor = styles[`border${cap}Color` as keyof VisualStyles]
    if (width !== '0px' && borderStyle !== 'none') {
      declarations.push({ cssName: `border-${edge}`, value: `${width} ${borderStyle} ${borderColor}` })
    }
  }

  addIfMeaningful(declarations, 'border-radius', styles.borderRadius, styles.borderRadius !== '0px')
  addIfMeaningful(declarations, 'box-shadow', styles.boxShadow, styles.boxShadow !== 'none')
  return declarations
}

export function buildCssSnippet(inspection: PixelInspection): string {
  const selector = `${inspection.tagName}${inspection.id ? `#${escapeSelectorPart(inspection.id)}` : ''}${inspection.className ? `.${inspection.className.trim().split(/\s+/).map(escapeSelectorPart).join('.')}` : ''}`
  const declarations = getCssDeclarations(inspection)
    .map(({ cssName, value }) => `  ${cssName}: ${value};`)
    .join('\n')
  return `${selector || 'element'} {\n${declarations}\n}`
}

function addIfMeaningful(declarations: Declaration[], cssName: string, value: string, include: boolean): void {
  if (include && value) declarations.push({ cssName, value })
}

function escapeSelectorPart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, (character) => `\\${character}`)
}
