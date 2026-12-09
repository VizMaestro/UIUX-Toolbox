import { expect, test, type Page } from '@playwright/test'
import type { PixelInspectorRuntimeMessage } from '../src/sidepanel/utils/pixelInspector'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    interface ChromeTestWindow extends Window {
      chrome?: {
        storage: { session: { get: (key: string) => Promise<{ pixelInspectorTarget: { tabId: number; origin: string } }> } }
        runtime: {
          onMessage: {
            addListener: (listener: (message: PixelInspectorRuntimeMessage) => void) => void
            removeListener: (listener: (message: PixelInspectorRuntimeMessage) => void) => void
          }
        }
      }
      __messageListeners?: Array<(message: PixelInspectorRuntimeMessage) => void>
      __clipboardText?: string
      __clipboardFail?: boolean
    }
    const testWindow = window as ChromeTestWindow
    testWindow.__messageListeners = []
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          if (testWindow.__clipboardFail) throw new Error('Clipboard unavailable')
          testWindow.__clipboardText = text
        },
      },
    })
    Object.defineProperty(window, 'chrome', {
      configurable: true,
      value: {
        storage: { session: { get: async () => ({ pixelInspectorTarget: { tabId: 123, origin: 'https://example.test' } }) } },
        runtime: {
          onMessage: {
            addListener: (listener: (message: PixelInspectorRuntimeMessage) => void) => testWindow.__messageListeners?.push(listener),
            removeListener: (listener: (message: PixelInspectorRuntimeMessage) => void) => {
              testWindow.__messageListeners = testWindow.__messageListeners?.filter((registered) => registered !== listener)
            },
          },
        },
      },
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Dev Toolbox', exact: true }).click()
  await page.getByRole('button', { name: /Pixel Inspector/ }).click()
})

test('streams hover measurements, pins a clicked element without page actions, copies CSS, and stops cleanly', async ({ page }) => {
  const website = await page.context().newPage()
  await website.setContent(`
    <style>body { margin: 0; }</style>
    <button id="inspect-target" class="primary large" style="position:fixed;top:70px;left:40px;width:120px;height:60px;padding:8px;margin:5px;border:2px solid rgb(10,20,30)" onclick="window.clickCount=(window.clickCount||0)+1">Inspect target</button>
    <button id="inspect-target-two" style="position:fixed;top:180px;left:40px;width:150px;height:40px;padding:4px;margin:2px;border:1px solid rgb(30,40,50)">Second target</button>
    <a id="inspect-link" href="#destination" style="position:fixed;top:250px;left:40px;width:110px;height:32px;background-color:rgb(245,246,241);border-radius:4px" onclick="window.linkClickCount=(window.linkClickCount||0)+1">Link target</a>
  `)
  await connectMockChrome(page, website)

  await page.getByRole('button', { name: 'Start inspecting this tab' }).click()
  const target = website.locator('#inspect-target')
  await target.hover()
  const highlight = website.locator('#uiux-toolbox-pixel-inspector-overlay .highlight')
  await expect(highlight).toBeVisible()
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay .instructions')).toContainText('click to pin safely')
  const labelBox = await website.locator('#uiux-toolbox-pixel-inspector-overlay .element-label').boundingBox()
  expect(labelBox).not.toBeNull()
  expect((labelBox?.x ?? 0) + (labelBox?.width ?? 0)).toBeLessThanOrEqual(367)
  await website.screenshot({ path: '/tmp/uiux-toolbox-pixel-inspector.png' })

  await expect(page.getByRole('heading', { name: 'Hovered element' })).toBeVisible()
  await expect(page.getByText('button#inspect-target.primary.large', { exact: true })).toBeVisible()
  await expect(page.locator('.measurement-item').filter({ hasText: 'Width' })).toContainText('120 px')
  await expect(page.locator('.measurement-item').filter({ hasText: 'Height' })).toContainText('60 px')
  await expect(page.locator('.measurement-item').filter({ hasText: 'X position' })).toContainText('45 px')
  await expect(page.locator('.measurement-item').filter({ hasText: 'Y position' })).toContainText('75 px')
  await expect(page.locator('.box-model-group').filter({ hasText: 'Padding' })).toContainText('8px')
  await expect(page.locator('.box-model-group').filter({ hasText: 'Border' })).toContainText('2px')
  await expect(page.locator('.box-model-group').filter({ hasText: 'Margin' })).toContainText('5px')
  await website.locator('#inspect-target-two').hover()
  await expect(page.getByText('button#inspect-target-two', { exact: true })).toBeVisible()
  await expect(page.locator('.measurement-item').filter({ hasText: 'Width' })).toContainText('150 px')
  const originalUrl = website.url()
  await website.locator('#inspect-link').hover()
  await expect(page.getByText('a#inspect-link', { exact: true })).toBeVisible()
  await expect(page.locator('.measurement-item').filter({ hasText: 'Width' })).toContainText('110 px')
  await website.locator('#inspect-link').click()
  await expect(page.getByRole('heading', { name: 'Selected element' })).toBeVisible()
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay .instructions')).toContainText('page actions blocked')
  expect(website.url()).toBe(originalUrl)
  expect(await website.evaluate(() => (window as Window & { linkClickCount?: number }).linkClickCount ?? 0)).toBe(0)
  await website.locator('#inspect-target-two').hover()
  await expect(page.getByText('a#inspect-link', { exact: true })).toBeVisible()
  await expect(page.locator('.measurement-item').filter({ hasText: 'Width' })).toContainText('110 px')
  await website.locator('#inspect-target').click()
  expect(await website.evaluate(() => (window as Window & { clickCount?: number }).clickCount ?? 0)).toBe(0)
  await page.getByRole('button', { name: 'Copy CSS' }).click()
  await expect(page.locator('.copy-css-status')).toContainText('CSS copied')
  const copiedCss = await page.evaluate(() => (window as Window & { __clipboardText?: string }).__clipboardText)
  expect(copiedCss).toContain('a#inspect-link')
  expect(copiedCss).toContain('background-color:')
  expect(copiedCss).not.toMatch(/(?:^|\s)(?:width|height|left|right|top|bottom|position)\s*:/m)
  await expect(page.locator('.css-grabber pre')).not.toContainText(/(?:^|\s)(?:width|height|left|right|top|bottom|position)\s*:/m)
  await page.screenshot({ path: '/tmp/uiux-toolbox-pixel-inspector-result.png', fullPage: true })
  await page.getByRole('button', { name: 'Stop inspection' }).click()
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toHaveCount(0)
  await expect(page.locator('.inspector-help')).toContainText('Inspection stopped')

  await website.close()
})

test('cancels with Escape and cleans up the overlay', async ({ page }) => {
  const website = await page.context().newPage()
  await website.setContent('<button id="target">Target</button>')
  await connectMockChrome(page, website)

  await page.getByRole('button', { name: 'Start inspecting this tab' }).click()
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toBeAttached()
  await website.keyboard.press('Escape')

  await expect(page.getByRole('status')).toContainText('Inspection stopped')
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toHaveCount(0)
  await website.close()
})

test('the toggle turns inspection off from the side panel', async ({ page }) => {
  const website = await page.context().newPage()
  await website.setContent('<button id="target">Target</button>')
  await connectMockChrome(page, website)

  await page.getByRole('button', { name: 'Start inspecting this tab' }).click()
  await expect(page.getByRole('button', { name: 'Stop inspection' })).toBeEnabled()
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toBeAttached()
  await page.getByRole('button', { name: 'Stop inspection' }).click()

  await expect(page.getByRole('status')).toContainText('Inspection stopped')
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toHaveCount(0)
  await website.close()
})

test('reports clipboard copy failures clearly', async ({ page }) => {
  const website = await page.context().newPage()
  await website.setContent('<button id="copy-target" style="width:90px;height:30px">Copy test</button>')
  await connectMockChrome(page, website)

  await page.getByRole('button', { name: 'Start inspecting this tab' }).click()
  await website.locator('#copy-target').hover()
  await expect(page.getByRole('heading', { name: 'Hovered element' })).toBeVisible()
  await page.evaluate(() => { (window as Window & { __clipboardFail?: boolean }).__clipboardFail = true })
  await page.getByRole('button', { name: 'Copy CSS' }).click()
  await expect(page.locator('.copy-css-status')).toContainText('Could not copy CSS')
  await page.getByRole('button', { name: 'Stop inspection' }).click()
  await website.close()
})

test('shows a clear message when Chrome rejects page injection', async ({ page }) => {
  const website = await page.context().newPage()
  await website.setContent('<p>Restricted page</p>')
  await connectMockChrome(page, website, true)

  await page.getByRole('button', { name: 'Start inspecting this tab' }).click()
  await expect(page.getByRole('alert')).toContainText('Chrome blocked inspection on this page')
  await website.close()
})

test('declares only active-tab access without persistent host permissions', async ({ request }) => {
  const response = await request.get('/manifest.json')
  expect(response.ok()).toBeTruthy()
  const manifest = await response.json() as { permissions: string[]; optional_host_permissions?: string[]; host_permissions?: string[]; content_scripts?: unknown[] }

  expect(manifest.permissions.sort()).toEqual(['activeTab', 'scripting', 'sidePanel', 'storage'].sort())
  expect(manifest.optional_host_permissions).toBeUndefined()
  expect(manifest.host_permissions).toBeUndefined()
  expect(manifest.content_scripts).toBeUndefined()
})

test('ships the local Figma CSS importer files', async ({ request }) => {
  for (const path of ['/figma-css-importer/manifest.json', '/figma-css-importer/code.js', '/figma-css-importer/ui.html', '/figma-css-importer/README.md']) {
    expect((await request.get(path)).ok(), `${path} should be available`).toBeTruthy()
  }
})

test('Figma importer applies styling while preserving selected-layer size and position', async ({ page, request }) => {
  const response = await request.get('/figma-css-importer/code.js')
  const pluginSource = await response.text()
  const result = await page.evaluate(async (source) => {
    interface MockNode {
      type: string
      width: number
      height: number
      x: number
      y: number
      fills: Array<{ type: string; color: { r: number; g: number; b: number }; opacity?: number }>
      strokes: Array<{ type: string; color: { r: number; g: number; b: number }; opacity?: number }>
      strokeWeight: number
      cornerRadius: number
      opacity: number
      effects: unknown[]
      resizeCalls: number
      resize: (width: number, height: number) => void
    }
    interface MockFigmaApi {
      showUI: (html: string, options: unknown) => void
      ui: {
        onmessage?: (message: { type: string; css: string }) => Promise<void>
        postMessage: (message: { type: string; text: string }) => void
      }
      currentPage: { selection: MockNode[] }
      mixed: string
      loadFontAsync: () => Promise<void>
    }

    const node: MockNode = {
      type: 'RECTANGLE', width: 120, height: 60, x: 10, y: 20, fills: [], strokes: [],
      strokeWeight: 0, cornerRadius: 0, opacity: 1, effects: [], resizeCalls: 0,
      resize(width, height) { this.resizeCalls += 1; this.width = width; this.height = height },
    }
    let resultMessage = ''
    const figmaMock: MockFigmaApi = {
      showUI: () => undefined,
      ui: { postMessage: (message) => { resultMessage = message.text } },
      currentPage: { selection: [node] },
      mixed: 'MIXED',
      loadFontAsync: async () => undefined,
    }
    const runPlugin = new Function('figma', '__html__', source) as (api: MockFigmaApi, html: string) => void
    runPlugin(figmaMock, '<div></div>')
    await figmaMock.ui.onmessage?.({
      type: 'apply-css',
      css: '.card { width: 500px; height: 400px; position: absolute; left: 90px; top: 80px; background-color: rgb(10, 20, 30); border-radius: 12px; opacity: 0.75; }',
    })
    return {
      width: node.width,
      height: node.height,
      x: node.x,
      y: node.y,
      resizeCalls: node.resizeCalls,
      fillColor: node.fills[0]?.color,
      cornerRadius: node.cornerRadius,
      opacity: node.opacity,
      resultMessage,
    }
  }, pluginSource)

  expect(result.width).toBe(120)
  expect(result.height).toBe(60)
  expect(result.x).toBe(10)
  expect(result.y).toBe(20)
  expect(result.resizeCalls).toBe(0)
  expect(result.fillColor).toEqual({ r: 10 / 255, g: 20 / 255, b: 30 / 255 })
  expect(result.cornerRadius).toBe(12)
  expect(result.opacity).toBe(0.75)
  expect(result.resultMessage).toContain('Size and position were preserved')
})

async function connectMockChrome(sidePanel: Page, website: Page, rejectInjection = false) {
  await sidePanel.exposeFunction('__stopInjectedPicker', async (reason: string) => website.evaluate((stopReason) => {
    document.dispatchEvent(new CustomEvent('uiux-toolbox:stop-picker', { detail: stopReason }))
    return !document.getElementById('uiux-toolbox-pixel-inspector-overlay')
  }, reason))
  await website.exposeFunction('__sendInspectorMessage', async (message: PixelInspectorRuntimeMessage) => sidePanel.evaluate((payload) => {
    const testWindow = window as Window & { __messageListeners?: Array<(event: PixelInspectorRuntimeMessage) => void> }
    for (const listener of testWindow.__messageListeners ?? []) listener(payload)
  }, message))
  await sidePanel.exposeFunction('__runInjectedPicker', async (functionSource: string, tabId: number) => website.evaluate(({ source, selectedTabId }) => {
    interface PickerTestWindow extends Window {
      __sendInspectorMessage: (message: PixelInspectorRuntimeMessage) => Promise<void>
    }
    const testWindow = window as PickerTestWindow
    Object.defineProperty(window, 'chrome', {
      configurable: true,
      value: { runtime: { sendMessage: (message: PixelInspectorRuntimeMessage) => testWindow.__sendInspectorMessage(message) } },
    })
    const pageFunction = new Function(`return (${source})`)() as (tabId: number) => unknown
    return pageFunction(selectedTabId)
  }, { source: functionSource, selectedTabId: tabId }))

  await sidePanel.evaluate((shouldReject) => {
    interface MockChromeWindow extends Window {
      __runInjectedPicker: (functionSource: string) => Promise<unknown>
      __stopInjectedPicker: (reason: string) => Promise<boolean>
      chrome: Record<string, unknown>
    }

    const mockWindow = window as MockChromeWindow
    Object.defineProperty(window, 'chrome', {
      configurable: true,
      value: {
        ...mockWindow.chrome,
        storage: {
          ...(mockWindow.chrome.storage as Record<string, unknown>),
          session: {
            ...(mockWindow.chrome.storage as { session: Record<string, unknown> }).session,
            set: async () => undefined,
            remove: async () => undefined,
          },
        },
        runtime: mockWindow.chrome.runtime,
        scripting: {
          executeScript: async (injection: { func: (...args: (number | string)[]) => unknown; args?: (number | string)[] }) => {
            if (shouldReject) throw new Error('Cannot access contents of this page')
            const result = injection.args?.[0] === 'cancelled' || injection.args?.[0] === 'tab-switched'
              ? await mockWindow.__stopInjectedPicker(String(injection.args[0]))
              : await mockWindow.__runInjectedPicker(injection.func.toString(), Number(injection.args?.[0] ?? 123))
            return [{ result }]
          },
        },
      },
    })
  }, rejectInjection)
}
