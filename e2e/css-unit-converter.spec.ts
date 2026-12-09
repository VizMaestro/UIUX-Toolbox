import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Dev Toolbox', exact: true }).click()
  await page.getByRole('button', { name: /CSS Unit Converter/ }).click()
})

test('converts px to rem and flips the converted value back to the source', async ({ page }) => {
  const sourceValue = page.getByRole('textbox', { name: 'Source value' })
  const convertedValue = page.getByRole('textbox', { name: 'Converted value' })

  await expect(convertedValue).toHaveValue('2')
  await page.getByRole('button', { name: /Swap source and target/ }).click()
  await expect(sourceValue).toHaveValue('2')
  await expect(page.getByRole('combobox', { name: 'Source unit' })).toContainText('rem')
  await expect(convertedValue).toHaveValue('32')
  await expect(page.getByRole('combobox', { name: 'Target unit' })).toContainText('px')

  await page.screenshot({ path: '/tmp/uiux-toolbox-converter.png', fullPage: true })
})

test('opens required context for relative units and converts percentages', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Target unit' }).click()
  await page.getByRole('option', { name: '% · reference size' }).click()

  await expect(page.locator('details.context-disclosure')).toHaveAttribute('open', '')
  await expect(page.getByRole('alert')).toContainText('% reference size')
  await page.getByRole('textbox', { name: '% reference size in pixels' }).fill('400')
  await expect(page.getByRole('textbox', { name: 'Converted value' })).toHaveValue('8')
})

test('converts viewport and physical CSS units with the supplied context', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Source value' }).fill('50')
  await page.getByRole('combobox', { name: 'Source unit' }).click()
  await page.getByRole('option', { name: 'vw · viewport width' }).click()
  await page.getByRole('combobox', { name: 'Target unit' }).click()
  await page.getByRole('option', { name: 'px · Figma default' }).click()
  await page.getByRole('textbox', { name: 'Viewport width in pixels' }).fill('1440')
  await expect(page.getByRole('textbox', { name: 'Converted value' })).toHaveValue('720')

  await page.getByRole('combobox', { name: 'Target unit' }).click()
  await page.getByRole('option', { name: 'in · inches' }).click()
  await expect(page.getByRole('textbox', { name: 'Converted value' })).toHaveValue('7.5')
})

test('validates empty and negative source values', async ({ page }) => {
  const sourceValue = page.getByRole('textbox', { name: 'Source value' })

  await sourceValue.fill('')
  await expect(page.getByRole('alert')).toHaveText('Enter a value to convert.')
  await sourceValue.fill('-4')
  await expect(page.getByRole('alert')).toHaveText('Value cannot be negative.')
})

test('fits a narrow 320 px side panel without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  const widths = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth }))
  expect(widths.document).toBeLessThanOrEqual(widths.viewport)
})
