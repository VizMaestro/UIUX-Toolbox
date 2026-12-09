export interface BoxEdges {
  top: string
  right: string
  bottom: string
  left: string
}

export interface PixelInspection {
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
}

export type PixelInspectionOutcome =
  | { status: 'selected'; inspection: PixelInspection }
  | { status: 'cancelled' }

export async function inspectActiveTab(onTabSelected: (tabId: number) => void): Promise<PixelInspectionOutcome> {
  const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  if (activeTab?.id === undefined) {
    throw new Error('No active tab is available to inspect.')
  }
  onTabSelected(activeTab.id)

  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: activeTab.id },
    func: installElementPicker,
  })

  const outcome = injection?.result as PixelInspectionOutcome | undefined
  if (!outcome) throw new Error('The element picker did not return a result.')
  return outcome
}

export async function cancelActiveTabInspection(tabId: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: cancelElementPicker,
  })
}

function cancelElementPicker(): void {
  const overlay = document.getElementById('uiux-toolbox-pixel-inspector-overlay')
  if (!overlay) return
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
}

function installElementPicker(): Promise<PixelInspectionOutcome> {
  return new Promise((resolve) => {
    const overlayId = 'uiux-toolbox-pixel-inspector-overlay'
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
    instructions.textContent = 'Hover to highlight · click an element to inspect'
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
    const round = (value: number): number => Math.round(value * 100) / 100

    const findElement = (event: Event): Element | null => {
      for (const target of event.composedPath()) {
        if (target instanceof Element && !shadow.contains(target) && target !== host) return target
      }
      return event.target instanceof Element ? event.target : null
    }

    const describeElement = (element: Element): string => {
      const id = element.id ? `#${element.id}` : ''
      const classNames = Array.from(element.classList).slice(0, 3).map((name) => `.${name}`).join('')
      return `${element.tagName.toLowerCase()}${id}${classNames}`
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
    }

    const onPointerMove = (event: PointerEvent): void => updateHighlight(findElement(event))
    const onScrollOrResize = (): void => updateHighlight(hoveredElement)

    const cleanup = (): void => {
      document.removeEventListener('pointermove', onPointerMove, true)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('scroll', onScrollOrResize, true)
      window.removeEventListener('resize', onScrollOrResize)
      host.remove()
    }

    const onClick = (event: MouseEvent): void => {
      const element = findElement(event)
      if (!element) return

      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()

      const rect = element.getBoundingClientRect()
      const computed = window.getComputedStyle(element)
      const edges = (prefix: 'padding' | 'border' | 'margin'): BoxEdges => ({
        top: prefix === 'border' ? computed.borderTopWidth : computed.getPropertyValue(`${prefix}-top`),
        right: prefix === 'border' ? computed.borderRightWidth : computed.getPropertyValue(`${prefix}-right`),
        bottom: prefix === 'border' ? computed.borderBottomWidth : computed.getPropertyValue(`${prefix}-bottom`),
        left: prefix === 'border' ? computed.borderLeftWidth : computed.getPropertyValue(`${prefix}-left`),
      })

      const inspection: PixelInspection = {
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
      }

      cleanup()
      resolve({ status: 'selected', inspection })
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      cleanup()
      resolve({ status: 'cancelled' })
    }

    document.addEventListener('pointermove', onPointerMove, true)
    document.addEventListener('click', onClick, true)
    document.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('scroll', onScrollOrResize, true)
    window.addEventListener('resize', onScrollOrResize)
  })
}
