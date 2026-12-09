import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Dev Toolbox', exact: true }).click()
})

test('converts px to rem and flips the converted value back to the source', async ({ page }) => {
  await openCssConverter(page)
  const sourceValue = page.getByRole('textbox', { name: 'Source value' })
  const targetValue = page.getByRole('textbox', { name: 'Target value' })

  await expect(targetValue).toHaveValue('2')
  await page.getByRole('button', { name: /Swap source and target/ }).click()
  await expect(sourceValue).toHaveValue('2')
  await expect(page.getByRole('combobox', { name: 'Source unit' })).toContainText('rem')
  await expect(targetValue).toHaveValue('32')
  await expect(page.getByRole('combobox', { name: 'Target unit' })).toContainText('px')

  await page.screenshot({ path: '/tmp/uiux-toolbox-converter.png', fullPage: true })
})

test('recalculates the source while typing in the target field', async ({ page }) => {
  await openCssConverter(page)
  const sourceValue = page.getByRole('textbox', { name: 'Source value' })
  const targetValue = page.getByRole('textbox', { name: 'Target value' })

  await targetValue.fill('3')
  await expect(sourceValue).toHaveValue('48')
  await expect(targetValue).toHaveValue('3')

  await page.getByRole('button', { name: /Swap source and target/ }).click()
  await expect(sourceValue).toHaveValue('3')
  await expect(page.getByRole('combobox', { name: 'Source unit' })).toContainText('rem')
  await expect(targetValue).toHaveValue('48')
})

test('supports px to points, target-side entry, and reversing both value and units', async ({ page }) => {
  await openCssConverter(page)
  const sourceValue = page.getByRole('textbox', { name: 'Source value' })
  const targetValue = page.getByRole('textbox', { name: 'Target value' })

  await page.getByRole('combobox', { name: 'Target unit' }).click()
  await page.getByRole('option', { name: 'pt · points' }).click()
  await expect(targetValue).toHaveValue('24')

  await targetValue.fill('36')
  await expect(sourceValue).toHaveValue('48')
  await page.getByRole('button', { name: /Swap source and target/ }).click()
  await expect(sourceValue).toHaveValue('36')
  await expect(page.getByRole('combobox', { name: 'Source unit' })).toContainText('pt')
  await expect(targetValue).toHaveValue('48')
  await expect(page.getByRole('combobox', { name: 'Target unit' })).toContainText('px')
})

test('opens required context for relative units and converts percentages', async ({ page }) => {
  await openCssConverter(page)
  await page.getByRole('combobox', { name: 'Target unit' }).click()
  await page.getByRole('option', { name: '% · reference size' }).click()

  await expect(page.locator('details.context-disclosure')).toHaveAttribute('open', '')
  await expect(page.getByRole('alert')).toContainText('% reference size')
  await page.getByRole('textbox', { name: '% reference size in pixels' }).fill('400')
  await expect(page.getByRole('textbox', { name: 'Target value' })).toHaveValue('8')
})

test('converts viewport and physical CSS units with the supplied context', async ({ page }) => {
  await openCssConverter(page)
  await page.getByRole('textbox', { name: 'Source value' }).fill('50')
  await page.getByRole('combobox', { name: 'Source unit' }).click()
  await page.getByRole('option', { name: 'vw · viewport width' }).click()
  await page.getByRole('combobox', { name: 'Target unit' }).click()
  await page.getByRole('option', { name: 'px · Figma default' }).click()
  await page.getByRole('textbox', { name: 'Viewport width in pixels' }).fill('1440')
  await expect(page.getByRole('textbox', { name: 'Target value' })).toHaveValue('720')

  await page.getByRole('combobox', { name: 'Target unit' }).click()
  await page.getByRole('option', { name: 'in · inches' }).click()
  await expect(page.getByRole('textbox', { name: 'Target value' })).toHaveValue('7.5')
})

test('validates empty and negative source values', async ({ page }) => {
  await openCssConverter(page)
  const sourceValue = page.getByRole('textbox', { name: 'Source value' })

  await sourceValue.fill('')
  await expect(page.getByRole('alert')).toHaveText('Enter a value to convert.')
  await sourceValue.fill('-4')
  await expect(page.getByRole('alert')).toHaveText('Value cannot be negative.')
})

test('fits a narrow 320 px side panel without horizontal scrolling', async ({ page }) => {
  await openCssConverter(page)
  await page.setViewportSize({ width: 320, height: 800 })
  const widths = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth }))
  expect(widths.document).toBeLessThanOrEqual(widths.viewport)
})

async function openCssConverter(page: Page) {
  await page.getByRole('button', { name: /CSS Unit Converter/ }).click()
}
