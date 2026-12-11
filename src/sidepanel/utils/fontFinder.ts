import { getPixelInspectorTarget, type PixelInspectorTarget } from './pixelInspector'

export interface FontStackResult {
  fontFamily: string
  fontSizes: string[]
  fontWeights: string[]
  fontStyles: string[]
  elementCount: number
}

export interface FontFamilyGroup {
  primaryFamily: string
  stacks: FontStackResult[]
  fontSizes: string[]
  fontWeights: string[]
  fontStyles: string[]
  elementCount: number
}

export function groupFontStacks(stacks: FontStackResult[]): FontFamilyGroup[] {
  const groups = new Map<string, FontFamilyGroup>()

  for (const stack of stacks) {
    const primaryFamily = splitFontFamilyNames(stack.fontFamily)[0] ?? stack.fontFamily
    const key = primaryFamily.toLocaleLowerCase()
    const group = groups.get(key) ?? {
      primaryFamily,
      stacks: [],
      fontSizes: [],
      fontWeights: [],
      fontStyles: [],
      elementCount: 0,
    }
    group.stacks.push(stack)
    group.fontSizes = union(group.fontSizes, stack.fontSizes)
    group.fontWeights = union(group.fontWeights, stack.fontWeights)
    group.fontStyles = union(group.fontStyles, stack.fontStyles)
    group.elementCount += stack.elementCount
    groups.set(key, group)
  }

  return Array.from(groups.values()).sort((left, right) => right.elementCount - left.elementCount || left.primaryFamily.localeCompare(right.primaryFamily))
}

export function splitFontFamilyNames(stack: string): string[] {
  const names: string[] = []
  let start = 0
  let quote: '"' | "'" | null = null
  let escaped = false
  for (let index = 0; index < stack.length; index += 1) {
    const character = stack[index]
    if (escaped) {
      escaped = false
    } else if (character === '\\') {
      escaped = true
    } else if (quote && character === quote) {
      quote = null
    } else if (!quote && (character === '"' || character === "'")) {
      quote = character
    } else if (!quote && character === ',') {
      names.push(unquoteFamily(stack.slice(start, index)))
      start = index + 1
    }
  }
  names.push(unquoteFamily(stack.slice(start)))
  return names.filter(Boolean)
}

function unquoteFamily(value: string): string {
  const family = value.trim()
  return family.length >= 2 && (family.startsWith('"') && family.endsWith('"') || family.startsWith("'") && family.endsWith("'"))
    ? family.slice(1, -1)
    : family
}

function union(previous: string[], next: string[]): string[] {
  return Array.from(new Set([...previous, ...next])).sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
}

export async function scanActivePageFonts(): Promise<FontStackResult[]> {
  const target = await getPixelInspectorTarget()
  if (!target) {
    throw new Error('Open UIUX Toolbox from its toolbar icon while the webpage you want to scan is active.')
  }

  const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  if (activeTab?.id !== target.tabId) {
    throw new Error('The active tab changed. Open UIUX Toolbox on the page you want to scan, then try again.')
  }

  const tab = await chrome.tabs.get(target.tabId)
  if (!tab.url || getOrigin(tab.url) !== target.origin) {
    throw new Error('This page changed since UIUX Toolbox was opened. Reopen the extension on the page, then scan again.')
  }

  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: target.tabId },
    func: scanVisibleFontStacks,
  })

  return injection?.result ?? []
}

function getOrigin(url: string): string | null {
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

function scanVisibleFontStacks(): FontStackResult[] {
  const fonts = new Map<string, { sizes: Set<string>; weights: Set<string>; styles: Set<string>; count: number }>()
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight

  for (const element of document.body.querySelectorAll('*')) {
    const hasDirectText = Array.from(element.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && Boolean(node.textContent?.trim()),
    )
    if (!hasDirectText) continue

    const rect = element.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0 || rect.right <= 0 || rect.bottom <= 0 || rect.left >= viewportWidth || rect.top >= viewportHeight) continue

    let visible = true
    for (let ancestor: Element | null = element; ancestor; ancestor = ancestor.parentElement) {
      const ancestorStyle = window.getComputedStyle(ancestor)
      if (ancestorStyle.display === 'none' || ancestorStyle.visibility === 'hidden' || ancestorStyle.visibility === 'collapse' || Number(ancestorStyle.opacity) === 0) {
        visible = false
        break
      }
    }
    if (!visible) continue

    const computed = window.getComputedStyle(element)
    const fontFamily = computed.fontFamily.trim()
    if (!fontFamily) continue

    const existing = fonts.get(fontFamily) ?? {
      sizes: new Set<string>(),
      weights: new Set<string>(),
      styles: new Set<string>(),
      count: 0,
    }
    existing.sizes.add(computed.fontSize)
    existing.weights.add(computed.fontWeight)
    existing.styles.add(computed.fontStyle)
    existing.count += 1
    fonts.set(fontFamily, existing)
  }

  const sorted = (values: Set<string>): string[] => Array.from(values).sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
  return Array.from(fonts, ([fontFamily, details]) => ({
    fontFamily,
    fontSizes: sorted(details.sizes),
    fontWeights: sorted(details.weights),
    fontStyles: sorted(details.styles),
    elementCount: details.count,
  })).sort((left, right) => right.elementCount - left.elementCount || left.fontFamily.localeCompare(right.fontFamily))
}

export type { PixelInspectorTarget }
