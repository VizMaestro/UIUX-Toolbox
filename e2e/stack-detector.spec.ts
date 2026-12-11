import { expect, test, type Page } from '@playwright/test'
import { detectTechnologiesInPage, type TechnologyDetection } from '../src/sidepanel/utils/stackDetector'

const sampleDetections: TechnologyDetection[] = [
  { name: 'React', category: 'Frameworks', evidence: ['Page contains the recognizable [data-reactroot] DOM marker.'] },
  { name: 'jQuery', category: 'Libraries', evidence: ['JavaScript global window.jQuery is present.'] },
  { name: 'Google Tag Manager', category: 'Analytics', evidence: ['Script loaded from www.googletagmanager.com/gtm.js.'] },
  { name: 'WordPress', category: 'CMS', evidence: ['The page\'s generator metadata identifies WordPress.'] },
  { name: 'Amazon CloudFront', category: 'Infrastructure', evidence: ['Stylesheet loaded from assets.cloudfront.net/site.css.'] },
]

test('scans on request and lists evidence grouped by technology category', async ({ page }) => {
  await installStackDetectorMock(page, sampleDetections)
  const externalRequests: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:4173/')) externalRequests.push(request.url())
  })

  await openStackDetector(page)
  await expect(page.getByRole('button', { name: 'Scan this page' })).toBeVisible()
  expect(await page.evaluate(() => (window as Window & { __stackScanCalls?: number }).__stackScanCalls)).toBe(0)

  await page.getByRole('button', { name: 'Scan this page' }).click()
  await expect(page.getByRole('heading', { name: 'React' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Frameworks' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Libraries' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Analytics' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'CMS' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Infrastructure' })).toBeVisible()
  await expect(page.getByText('[data-reactroot]', { exact: false })).toBeVisible()
  await page.screenshot({ path: '/tmp/uiux-toolbox-stack-detector.png', fullPage: true })
  expect(await page.evaluate(() => (window as Window & { __stackScanCalls?: number }).__stackScanCalls)).toBe(1)
  expect(await page.evaluate(() => (window as Window & { __stackExecutionWorld?: string }).__stackExecutionWorld)).toBe('MAIN')
  expect(externalRequests).toEqual([])
})

test('shows an honest empty state when no supported signals are found', async ({ page }) => {
  await installStackDetectorMock(page, [])
  await openStackDetector(page)
  await page.getByRole('button', { name: 'Scan this page' }).click()

  await expect(page.getByText('No recognizable signals detected')).toBeVisible()
  await expect(page.getByText('This does not mean the site has no framework.')).toBeVisible()
  await page.screenshot({ path: '/tmp/uiux-toolbox-stack-detector-empty.png', fullPage: true })
})

test('explains when Chrome blocks inspection', async ({ page }) => {
  await installStackDetectorMock(page, [], true)
  await openStackDetector(page)
  await page.getByRole('button', { name: 'Scan this page' }).click()

  await expect(page.getByRole('alert')).toContainText('Chrome cannot inspect this page')
})

test('classifies actual page globals, DOM markers, and generator metadata', async ({ page }) => {
  await page.setContent('<meta name="generator" content="WordPress"><script src="https://www.apple.com/metrics/ac-analytics/2.31.0/scripts/ac-analytics.js"></script><main data-reactroot><p>Example</p></main>')
  await page.evaluate(() => {
    Reflect.set(window, 'React', {})
    Reflect.set(window, 'jQuery', {})
  })
  await page.evaluate(() => { Object.defineProperty(document.querySelector('main'), '__reactFiber$test', { value: {}, enumerable: true }) })

  const detections = await page.evaluate(detectTechnologiesInPage)
  expect(detections.map((detection) => detection.name)).toEqual(['React', 'jQuery', 'Apple Analytics', 'WordPress'])
  expect(detections.find((detection) => detection.name === 'React')?.evidence.join(' ')).toContain('[data-reactroot]')
  expect(detections.find((detection) => detection.name === 'React')?.evidence.join(' ')).toContain('window.React')
  expect(detections.find((detection) => detection.name === 'React')?.evidence.join(' ')).toContain('runtime markers')
  expect(detections.find((detection) => detection.name === 'WordPress')?.evidence.join(' ')).toContain('generator metadata')
  expect(detections.find((detection) => detection.name === 'Apple Analytics')?.evidence.join(' ')).toContain('ac-analytics')
})

async function installStackDetectorMock(page: Page, detections: TechnologyDetection[], rejectInjection = false) {
  await page.addInitScript(({ detections: injectedDetections, rejectInjection: shouldReject }) => {
    interface StackDetectorWindow extends Window {
      chrome?: {
        storage: { session: { get: (key: string) => Promise<{ pixelInspectorTarget: { tabId: number; origin: string } }> } }
        tabs: {
          query: (query: { active: boolean; lastFocusedWindow: boolean }) => Promise<Array<{ id: number }>>
          get: (tabId: number) => Promise<{ url: string }>
        }
        scripting: { executeScript: (options: { target: { tabId: number }; func: () => unknown; world?: string }) => Promise<Array<{ result: unknown }>> }
      }
      __stackScanCalls?: number
      __stackExecutionWorld?: string
    }

    const testWindow = window as StackDetectorWindow
    testWindow.__stackScanCalls = 0
    Object.defineProperty(window, 'chrome', {
      configurable: true,
      value: {
        storage: { session: { get: async () => ({ pixelInspectorTarget: { tabId: 321, origin: 'http://127.0.0.1:4173' } }) } },
        tabs: {
          query: async () => [{ id: 321 }],
          get: async () => ({ url: 'http://127.0.0.1:4173/example' }),
        },
        scripting: {
          executeScript: async (options) => {
            testWindow.__stackScanCalls = (testWindow.__stackScanCalls ?? 0) + 1
            testWindow.__stackExecutionWorld = options.world
            if (shouldReject) throw new Error('Cannot access contents of this page.')
            return [{ result: injectedDetections }]
          },
        },
      },
    })
  }, { detections, rejectInjection })
  await page.goto('/')
}

async function openStackDetector(page: Page) {
  await page.getByRole('button', { name: 'Dev Toolbox', exact: true }).click()
  await page.getByRole('button', { name: /Stack Detector/ }).click()
}
