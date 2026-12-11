import { expect, test } from '@playwright/test'

test('scans on request and explains unique families and ordered CSS fallbacks', async ({ page }) => {
  await page.addInitScript(() => {
    interface FontFinderTestWindow extends Window {
      chrome?: {
        storage: { session: { get: (key: string) => Promise<{ pixelInspectorTarget: { tabId: number; origin: string } }> } }
        tabs: {
          query: (query: { active: boolean; lastFocusedWindow: boolean }) => Promise<Array<{ id: number }>>
          get: (tabId: number) => Promise<{ url: string }>
        }
        scripting: {
          executeScript: (options: { target: { tabId: number }; func: () => unknown }) => Promise<Array<{ result: unknown }>>
        }
      }
      __fontScanCalls?: number
      __clipboardText?: string
    }

    const testWindow = window as FontFinderTestWindow
    testWindow.__fontScanCalls = 0
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => { testWindow.__clipboardText = text } },
    })
    Object.defineProperty(window, 'chrome', {
      configurable: true,
      value: {
        storage: { session: { get: async () => ({ pixelInspectorTarget: { tabId: 123, origin: 'https://site.test' } }) } },
        tabs: {
          query: async () => [{ id: 123 }],
          get: async () => ({ url: 'https://site.test/design' }),
        },
        scripting: {
          executeScript: async () => {
            testWindow.__fontScanCalls = (testWindow.__fontScanCalls ?? 0) + 1
            return [{ result: [
              { fontFamily: '"Inter", "SF Pro Icons", "Helvetica Neue", Helvetica, Arial, sans-serif', fontSizes: ['16px', '24px'], fontWeights: ['400', '700'], fontStyles: ['normal'], elementCount: 12 },
              { fontFamily: '"Inter", "Myriad Set Pro", system-ui, sans-serif', fontSizes: ['18px'], fontWeights: ['600'], fontStyles: ['normal'], elementCount: 5 },
              { fontFamily: 'Georgia, serif', fontSizes: ['18px'], fontWeights: ['400'], fontStyles: ['italic'], elementCount: 3 },
            ] }]
          },
        },
      },
    })
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Dev Toolbox', exact: true }).click()
  await page.getByRole('button', { name: /Font Finder/ }).click()
  await expect(page.getByRole('button', { name: 'Scan this page' })).toBeVisible()
  expect(await page.evaluate(() => (window as Window & { __fontScanCalls?: number }).__fontScanCalls)).toBe(0)

  await page.getByRole('button', { name: 'Scan this page' }).click()
  await expect(page.getByRole('heading', { name: 'Font families (2)' })).toBeVisible()
  await expect(page.locator('.font-result-item')).toHaveCount(2)
  await expect(page.locator('.font-result-item').first()).toContainText('Inter')
  await expect(page.locator('.font-result-item').first()).toContainText('17 elements · 2 fallback lists')
  await expect(page.getByText('Georgia', { exact: true }).first()).toBeVisible()
  expect(await page.evaluate(() => (window as Window & { __fontScanCalls?: number }).__fontScanCalls)).toBe(1)

  const stackName = page.locator('.font-result-family').first()
  const fontSize = await stackName.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))
  expect(fontSize).toBeGreaterThanOrEqual(14)
  await expect(page.getByRole('combobox', { name: 'Font size' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Weight' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Style', exact: true })).toBeVisible()
  await expect(page.getByText('Sphinx of black quartz, judge my vow.')).toBeVisible()

  await expect(page.locator('.font-fallbacks')).toContainText('SF Pro Icons')
  await expect(page.locator('.font-fallbacks')).toContainText('Helvetica Neue')
  await expect(page.locator('.font-fallbacks')).toContainText('Helvetica')
  await expect(page.locator('.font-fallbacks')).toContainText('Fallback 3')
  await page.screenshot({ path: '/tmp/uiux-toolbox-font-finder.png', fullPage: true })

  await page.getByRole('combobox', { name: 'Page font list' }).click()
  await page.getByRole('option', { name: 'Variant 2 · 5 elements' }).click()
  await expect(page.locator('.font-fallbacks')).toContainText('Myriad Set Pro')

  await page.getByRole('button', { name: 'Rescan this page' }).click()
  await expect(page.getByRole('heading', { name: 'Font families (2)' })).toBeVisible()
  expect(await page.evaluate(() => (window as Window & { __fontScanCalls?: number }).__fontScanCalls)).toBe(2)

  await page.getByRole('combobox', { name: 'Page font list' }).click()
  await page.getByRole('option', { name: 'Variant 2 · 5 elements' }).click()
  await page.getByRole('button', { name: 'Copy CSS' }).click()
  await expect(page.locator('.font-finder-status')).toContainText('Typography CSS copied')
  const copiedCss = await page.evaluate(() => (window as Window & { __clipboardText?: string }).__clipboardText)
  expect(copiedCss).toContain('font-family: "Inter", "Myriad Set Pro", system-ui, sans-serif;')
})
