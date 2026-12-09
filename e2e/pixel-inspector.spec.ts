import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Dev Toolbox', exact: true }).click()
  await page.getByRole('button', { name: /Pixel Inspector/ }).click()
})

test('highlights a hovered element, reports its box model, then removes the overlay', async ({ page }) => {
  const website = await page.context().newPage()
  await website.setContent(`
    <style>body { margin: 0; }</style>
    <button id="inspect-target" class="primary large" style="position:fixed;top:70px;left:40px;width:120px;height:60px;padding:8px;margin:5px;border:2px solid rgb(10,20,30)" onclick="window.clickCount=(window.clickCount||0)+1">Inspect target</button>
  `)
  await connectMockChrome(page, website)

  await page.getByRole('button', { name: 'Start inspecting this tab' }).click()
  const target = website.locator('#inspect-target')
  await target.hover()
  const highlight = website.locator('#uiux-toolbox-pixel-inspector-overlay .highlight')
  await expect(highlight).toBeVisible()
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay .instructions')).toContainText('click an element')
  const labelBox = await website.locator('#uiux-toolbox-pixel-inspector-overlay .element-label').boundingBox()
  expect(labelBox).not.toBeNull()
  expect((labelBox?.x ?? 0) + (labelBox?.width ?? 0)).toBeLessThanOrEqual(367)
  await website.screenshot({ path: '/tmp/uiux-toolbox-pixel-inspector.png' })

  await target.click()
  await expect(page.getByRole('heading', { name: 'Selected element' })).toBeVisible()
  await expect(page.getByText('button#inspect-target.primary.large')).toBeVisible()
  await expect(page.locator('.measurement-item').filter({ hasText: 'Width' })).toContainText('120 px')
  await expect(page.locator('.measurement-item').filter({ hasText: 'Height' })).toContainText('60 px')
  await expect(page.locator('.measurement-item').filter({ hasText: 'X position' })).toContainText('45 px')
  await expect(page.locator('.measurement-item').filter({ hasText: 'Y position' })).toContainText('75 px')
  await expect(page.locator('.box-model-group').filter({ hasText: 'Padding' })).toContainText('8px')
  await expect(page.locator('.box-model-group').filter({ hasText: 'Border' })).toContainText('2px')
  await expect(page.locator('.box-model-group').filter({ hasText: 'Margin' })).toContainText('5px')
  await page.screenshot({ path: '/tmp/uiux-toolbox-pixel-inspector-result.png', fullPage: true })
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toHaveCount(0)
  expect(await website.evaluate(() => (window as Window & { clickCount?: number }).clickCount ?? 0)).toBe(0)

  await website.close()
})

test('cancels with Escape and cleans up the overlay', async ({ page }) => {
  const website = await page.context().newPage()
  await website.setContent('<button id="target">Target</button>')
  await connectMockChrome(page, website)

  await page.getByRole('button', { name: 'Start inspecting this tab' }).click()
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toBeAttached()
  await website.keyboard.press('Escape')

  await expect(page.getByRole('status')).toContainText('Inspection cancelled')
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toHaveCount(0)
  await website.close()
})

test('cancels from the side panel and cleans up the overlay', async ({ page }) => {
  const website = await page.context().newPage()
  await website.setContent('<button id="target">Target</button>')
  await connectMockChrome(page, website)

  await page.getByRole('button', { name: 'Start inspecting this tab' }).click()
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeEnabled()
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toBeAttached()
  await page.getByRole('button', { name: 'Cancel' }).click()

  await expect(page.getByRole('status')).toContainText('Inspection cancelled')
  await expect(website.locator('#uiux-toolbox-pixel-inspector-overlay')).toHaveCount(0)
  await website.close()
})

test('shows a clear message when Chrome rejects page injection', async ({ page }) => {
  const website = await page.context().newPage()
  await website.setContent('<p>Restricted page</p>')
  await connectMockChrome(page, website, true)

  await page.getByRole('button', { name: 'Start inspecting this tab' }).click()
  await expect(page.getByRole('alert')).toContainText('Chrome does not allow inspection on this page')
  await website.close()
})

test('declares only active-tab injection permissions and no host access', async ({ request }) => {
  const response = await request.get('/manifest.json')
  expect(response.ok()).toBeTruthy()
  const manifest = await response.json() as { permissions: string[]; host_permissions?: string[]; content_scripts?: unknown[] }

  expect(manifest.permissions.sort()).toEqual(['activeTab', 'scripting', 'sidePanel'].sort())
  expect(manifest.host_permissions).toBeUndefined()
  expect(manifest.content_scripts).toBeUndefined()
})

async function connectMockChrome(sidePanel: Page, website: Page, rejectInjection = false) {
  await sidePanel.exposeFunction('__runInjectedPicker', async (functionSource: string) => website.evaluate(async (source) => {
    const pageFunction = new Function(`return (${source})`) as () => () => unknown
    return await pageFunction()()
  }, functionSource))

  await sidePanel.evaluate((shouldReject) => {
    interface MockChromeWindow extends Window {
      __runInjectedPicker: (functionSource: string) => Promise<unknown>
    }

    const mockWindow = window as MockChromeWindow
    Object.defineProperty(window, 'chrome', {
      configurable: true,
      value: {
        tabs: { query: async () => [{ id: 123 }] },
        scripting: {
          executeScript: async (injection: { func: () => unknown }) => {
            if (shouldReject) throw new Error('Cannot access contents of this page')
            const result = await mockWindow.__runInjectedPicker(injection.func.toString())
            return [{ result }]
          },
        },
      },
    })
  }, rejectInjection)
}
