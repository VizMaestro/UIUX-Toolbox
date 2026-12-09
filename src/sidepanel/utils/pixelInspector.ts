export interface BoxEdges {
  top: string
  right: string
  bottom: string
  left: string
}

export interface PixelInspection {
  selected: boolean
  hasText: boolean
  tagName: string
  id: string | null
  className: string | null
  width: number
  height: number
  x: number
  y: number
  padding: BoxEdges
  border: BoxEdges
  margin: BoxEdges
  styles: VisualStyles
}

export interface VisualStyles {
  color: string
  backgroundColor: string
  fontFamily: string
  fontSize: string
  fontWeight: string
  lineHeight: string
  letterSpacing: string
  textAlign: string
  textDecoration: string
  opacity: string
  paddingTop: string
  paddingRight: string
  paddingBottom: string
  paddingLeft: string
  marginTop: string
  marginRight: string
  marginBottom: string
  marginLeft: string
  borderTopWidth: string
  borderRightWidth: string
  borderBottomWidth: string
  borderLeftWidth: string
  borderTopStyle: string
  borderRightStyle: string
  borderBottomStyle: string
  borderLeftStyle: string
  borderTopColor: string
  borderRightColor: string
  borderBottomColor: string
  borderLeftColor: string
  borderRadius: string
  boxShadow: string
}

export interface PixelInspectorTarget {
  tabId: number
  origin: string
}

export type PixelInspectorRuntimeMessage =
  | { type: 'pixel-inspector:target'; target: PixelInspectorTarget }
  | { type: 'pixel-inspector:update'; tabId: number; inspection: PixelInspection }
  | { type: 'pixel-inspector:stopped'; tabId: number; reason: 'cancelled' | 'tab-switched' }

export async function getPixelInspectorTarget(): Promise<PixelInspectorTarget | null> {
  const { pixelInspectorTarget } = await chrome.storage.session.get('pixelInspectorTarget') as {
    pixelInspectorTarget?: PixelInspectorTarget
  }
  return pixelInspectorTarget ?? null
}

export async function inspectTab(tabId: number, onTabSelected: (tabId: number) => void): Promise<void> {
  onTabSelected(tabId)

  await chrome.scripting.executeScript({
    target: { tabId },
    func: installElementPicker,
    args: [tabId],
  })
}

export async function cancelActiveTabInspection(tabId: number, reason: 'cancelled' | 'tab-switched' = 'cancelled'): Promise<void> {
  const [result] = await chrome.scripting.executeScript({
    target: { tabId },
    func: requestElementPickerStop,
    args: [reason],
  })
  if (!result?.result) {
    await chrome.runtime.sendMessage({ type: 'pixel-inspector:stopped', tabId, reason })
  }
}

function requestElementPickerStop(reason: 'cancelled' | 'tab-switched'): boolean {
  const overlay = document.getElementById('uiux-toolbox-pixel-inspector-overlay')
  if (!overlay) return false
  document.dispatchEvent(new CustomEvent('uiux-toolbox:stop-picker', { detail: reason }))
  return true
}

function installElementPicker(tabId: number): void {
    const overlayId = 'uiux-toolbox-pixel-inspector-overlay'
    document.dispatchEvent(new CustomEvent('uiux-toolbox:stop-picker', { detail: 'cancelled' }))
    document.getElementById(overlayId)?.remove()

    const host = document.createElement('div')
    host.id = overlayId
    host.setAttribute('aria-label', 'UIUX Toolbox element picker')
    host.style.setProperty('all', 'initial', 'important')
    host.style.setProperty('position', 'fixed', 'important')
    host.style.setProperty('inset', '0', 'important')
    host.style.setProperty('z-index', '2147483647', 'important')
    host.style.setProperty('pointer-events', 'none', 'important')

    const shadow = host.attachShadow({ mode: 'open' })
    const styles = document.createElement('style')
    styles.textContent = `
      :host { all: initial; }
      *, *::before, *::after { box-sizing: border-box; }
      .instructions { position: fixed; top: 14px; left: 50%; transform: translateX(-50%); max-width: calc(100vw - 24px); padding: 10px 14px; border: 1px solid rgba(255,255,255,.25); border-radius: 10px; background: #20211f; color: #fff; box-shadow: 0 5px 22px rgba(0,0,0,.28); font: 600 13px/1.35 Inter, ui-sans-serif, system-ui, sans-serif; white-space: nowrap; }
      .instructions kbd { display: inline-block; margin-left: 7px; padding: 2px 5px; border: 1px solid #686a62; border-radius: 4px; color: #e5f075; font: inherit; font-size: 11px; }
      .highlight { position: fixed; display: none; border: 2px solid #74851e; background: rgba(229,240,117,.2); box-shadow: 0 0 0 1px rgba(255,255,255,.85), 0 2px 12px rgba(24,31,3,.2); }
      .element-label { position: absolute; top: -27px; left: -2px; max-width: min(360px, calc(100vw - 24px)); overflow: hidden; padding: 4px 7px; border-radius: 5px 5px 5px 0; background: #59641d; color: #fff; font: 600 11px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace; text-overflow: ellipsis; white-space: nowrap; }
      .element-label.below { top: auto; bottom: -27px; border-radius: 0 5px 5px 5px; }
    `
    const instructions = document.createElement('div')
    instructions.className = 'instructions'
    instructions.setAttribute('role', 'status')
    instructions.textContent = 'Hover to inspect · click to pin safely'
    const escapeHint = document.createElement('kbd')
    escapeHint.textContent = 'Esc'
    instructions.append(escapeHint)
    const highlight = document.createElement('div')
    highlight.className = 'highlight'
    const label = document.createElement('div')
    label.className = 'element-label'
    highlight.append(label)
    shadow.append(styles, instructions, highlight)
    document.documentElement.append(host)

    let hoveredElement: Element | null = null
    let pinnedElement: Element | null = null
    const round = (value: number): number => Math.round(value * 100) / 100

    const findElement = (event: Event): Element | null => {
      for (const target of event.composedPath()) {
        if (target instanceof Element && !shadow.contains(target) && target !== host) return target
      }
      return event.target instanceof Element ? event.target : null
    }

    const updateHighlight = (element: Element | null): void => {
      hoveredElement = element
      if (!element) {
        highlight.style.display = 'none'
        return
      }

      const rect = element.getBoundingClientRect()
      highlight.style.display = 'block'
      highlight.style.left = `${rect.left}px`
      highlight.style.top = `${rect.top}px`
      highlight.style.width = `${rect.width}px`
      highlight.style.height = `${rect.height}px`
      label.textContent = `${describeElement(element)} · ${round(rect.width)} × ${round(rect.height)} px`
      const labelWidth = label.getBoundingClientRect().width
      const labelLeft = Math.max(8, Math.min(rect.left - 2, window.innerWidth - labelWidth - 8))
      label.style.left = `${labelLeft - rect.left - 2}px`
      label.classList.toggle('below', rect.top < 46)
      void chrome.runtime.sendMessage({
        type: 'pixel-inspector:update',
        tabId,
        inspection: measureElement(element, element === pinnedElement),
      }).catch(() => undefined)
    }

    const describeElement = (element: Element): string => {
      const id = element.id ? `#${element.id}` : ''
      const classNames = Array.from(element.classList).slice(0, 3).map((name) => `.${name}`).join('')
      return `${element.tagName.toLowerCase()}${id}${classNames}`
    }

    const measureElement = (element: Element, selected: boolean): PixelInspection => {
      const rect = element.getBoundingClientRect()
      const computed = window.getComputedStyle(element)
      const edges = (prefix: 'padding' | 'border' | 'margin'): BoxEdges => ({
        top: prefix === 'border' ? computed.borderTopWidth : computed.getPropertyValue(`${prefix}-top`),
        right: prefix === 'border' ? computed.borderRightWidth : computed.getPropertyValue(`${prefix}-right`),
        bottom: prefix === 'border' ? computed.borderBottomWidth : computed.getPropertyValue(`${prefix}-bottom`),
        left: prefix === 'border' ? computed.borderLeftWidth : computed.getPropertyValue(`${prefix}-left`),
      })

      return {
        selected,
        hasText: Boolean(element.textContent?.trim()),
        tagName: element.tagName.toLowerCase(),
        id: element.id || null,
        className: element.getAttribute('class')?.trim() || null,
        width: round(rect.width),
        height: round(rect.height),
        x: round(rect.x),
        y: round(rect.y),
        padding: edges('padding'),
        border: edges('border'),
        margin: edges('margin'),
        styles: {
          color: computed.color,
          backgroundColor: computed.backgroundColor,
          fontFamily: computed.fontFamily,
          fontSize: computed.fontSize,
          fontWeight: computed.fontWeight,
          lineHeight: computed.lineHeight,
          letterSpacing: computed.letterSpacing,
          textAlign: computed.textAlign,
          textDecoration: computed.textDecorationLine,
          opacity: computed.opacity,
          paddingTop: computed.paddingTop,
          paddingRight: computed.paddingRight,
          paddingBottom: computed.paddingBottom,
          paddingLeft: computed.paddingLeft,
          marginTop: computed.marginTop,
          marginRight: computed.marginRight,
          marginBottom: computed.marginBottom,
          marginLeft: computed.marginLeft,
          borderTopWidth: computed.borderTopWidth,
          borderRightWidth: computed.borderRightWidth,
          borderBottomWidth: computed.borderBottomWidth,
          borderLeftWidth: computed.borderLeftWidth,
          borderTopStyle: computed.borderTopStyle,
          borderRightStyle: computed.borderRightStyle,
          borderBottomStyle: computed.borderBottomStyle,
          borderLeftStyle: computed.borderLeftStyle,
          borderTopColor: computed.borderTopColor,
          borderRightColor: computed.borderRightColor,
          borderBottomColor: computed.borderBottomColor,
          borderLeftColor: computed.borderLeftColor,
          borderRadius: computed.borderRadius,
          boxShadow: computed.boxShadow,
        },
      }
    }

    const onPointerMove = (event: PointerEvent): void => {
      if (!pinnedElement) updateHighlight(findElement(event))
    }
    const onScrollOrResize = (): void => updateHighlight(hoveredElement)
    const suppressPageInteraction = (event: Event): void => {
      if (!pinnedElement) return
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
    }
    const onPointerDown = (event: PointerEvent): void => {
      if (event.button !== 0 || pinnedElement) {
        suppressPageInteraction(event)
        return
      }
      const element = findElement(event) ?? hoveredElement
      if (!element) return
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      pinnedElement = element
      updateHighlight(element)
      instructions.textContent = 'Element selected · page actions blocked · press Escape to stop'
      instructions.append(escapeHint)
    }

    const cleanup = (): void => {
      document.removeEventListener('pointermove', onPointerMove, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('mousedown', suppressPageInteraction, true)
      document.removeEventListener('click', suppressPageInteraction, true)
      document.removeEventListener('auxclick', suppressPageInteraction, true)
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('uiux-toolbox:stop-picker', onStopPicker as EventListener, true)
      window.removeEventListener('scroll', onScrollOrResize, true)
      window.removeEventListener('resize', onScrollOrResize)
      host.remove()
    }

    const stop = (reason: 'cancelled' | 'tab-switched'): void => {
      cleanup()
      void chrome.runtime.sendMessage({ type: 'pixel-inspector:stopped', tabId, reason }).catch(() => undefined)
    }

    const onStopPicker = (event: CustomEvent<'cancelled' | 'tab-switched'>): void => stop(event.detail)

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        event.stopImmediatePropagation()
        stop('cancelled')
        return
      }
      if (pinnedElement) suppressPageInteraction(event)
    }

    document.addEventListener('pointermove', onPointerMove, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('mousedown', suppressPageInteraction, true)
    document.addEventListener('click', suppressPageInteraction, true)
    document.addEventListener('auxclick', suppressPageInteraction, true)
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('uiux-toolbox:stop-picker', onStopPicker as EventListener, true)
    window.addEventListener('scroll', onScrollOrResize, true)
    window.addEventListener('resize', onScrollOrResize)
}
