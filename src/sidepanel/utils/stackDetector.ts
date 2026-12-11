import { getPixelInspectorTarget } from './pixelInspector'

export type StackCategory = 'Frameworks' | 'Libraries' | 'Analytics' | 'CMS' | 'Infrastructure'

export interface TechnologyDetection {
  name: string
  category: StackCategory
  evidence: string[]
}

export async function detectActiveTabStack(): Promise<TechnologyDetection[]> {
  const target = await getPixelInspectorTarget()
  if (!target) {
    throw new Error('Open UIUX Toolbox from its toolbar icon while the webpage you want to inspect is active.')
  }

  const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  if (activeTab?.id !== target.tabId) {
    throw new Error('The active tab changed. Open UIUX Toolbox on the page you want to inspect, then try again.')
  }

  const tab = await chrome.tabs.get(target.tabId)
  if (!tab.url || getOrigin(tab.url) !== target.origin) {
    throw new Error('This page changed since UIUX Toolbox was opened. Reopen the extension on the page, then try again.')
  }

  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: target.tabId },
    func: detectTechnologiesInPage,
    world: 'MAIN',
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

export function detectTechnologiesInPage(): TechnologyDetection[] {
  function describeResource(resourceUrl: string): string {
    try {
      const resource = new URL(resourceUrl)
      return `${resource.hostname}${resource.pathname}`.slice(0, 140)
    } catch {
      return 'a page resource'
    }
  }

  interface Signature {
    name: string
    category: StackCategory
    globals?: string[]
    selectors?: string[]
    resourceTokens?: string[]
    generatorTokens?: string[]
  }

  const signatures: Signature[] = [
    { name: 'React', category: 'Frameworks', globals: ['React'], selectors: ['[data-reactroot]', '[data-reactid]'], resourceTokens: ['/react-dom/', '/react.production.', '/react.min.js'] },
    { name: 'Vue.js', category: 'Frameworks', globals: ['Vue'], selectors: ['[data-v-app]', '[data-vue-meta]'], resourceTokens: ['/vue.global.', '/vue.runtime.', '/vue.min.js'] },
    { name: 'Angular', category: 'Frameworks', globals: ['ng'], selectors: ['[ng-version]', '[ng-app]'], resourceTokens: ['/@angular/', '/angular.min.js'] },
    { name: 'Svelte', category: 'Frameworks', globals: ['__svelte'], selectors: ['[data-svelte-h]'], resourceTokens: ['/svelte/'] },
    { name: 'Next.js', category: 'Frameworks', globals: ['__NEXT_DATA__'], selectors: ['#__next'], resourceTokens: ['/_next/'], generatorTokens: ['next.js'] },
    { name: 'Nuxt', category: 'Frameworks', globals: ['__NUXT__'], selectors: ['#__nuxt', '[data-nuxt-data]'], resourceTokens: ['/_nuxt/'], generatorTokens: ['nuxt'] },
    { name: 'Gatsby', category: 'Frameworks', selectors: ['#___gatsby'], resourceTokens: ['/gatsby-'], generatorTokens: ['gatsby'] },
    { name: 'jQuery', category: 'Libraries', globals: ['jQuery'], resourceTokens: ['/jquery.', '/jquery.min.js'] },
    { name: 'Bootstrap', category: 'Libraries', resourceTokens: ['/bootstrap.', '/bootstrap/'] },
    { name: 'Tailwind CSS', category: 'Libraries', resourceTokens: ['/tailwindcss/'], generatorTokens: ['tailwind css'] },
    { name: 'Google Analytics', category: 'Analytics', resourceTokens: ['google-analytics.com/analytics.js'] },
    { name: 'Google tag (gtag.js)', category: 'Analytics', resourceTokens: ['/gtag/js'] },
    { name: 'Google Tag Manager', category: 'Analytics', globals: ['google_tag_manager'], resourceTokens: ['/gtm.js'] },
    { name: 'Apple Analytics', category: 'Analytics', resourceTokens: ['/metrics/ac-analytics/'] },
    { name: 'Meta Pixel', category: 'Analytics', globals: ['fbq'], resourceTokens: ['/fbevents.js'] },
    { name: 'Hotjar', category: 'Analytics', resourceTokens: ['hotjar.com/'] },
    { name: 'Segment', category: 'Analytics', resourceTokens: ['cdn.segment.com/'] },
    { name: 'WordPress', category: 'CMS', selectors: ['[data-wp-interactive]'], resourceTokens: ['/wp-content/', '/wp-includes/'], generatorTokens: ['wordpress'] },
    { name: 'Drupal', category: 'CMS', globals: ['drupalSettings'], selectors: ['[data-drupal-selector]'], resourceTokens: ['/core/misc/drupal.js'], generatorTokens: ['drupal'] },
    { name: 'Shopify', category: 'CMS', globals: ['Shopify'], resourceTokens: ['cdn.shopify.com/'], generatorTokens: ['shopify'] },
    { name: 'Wix', category: 'CMS', globals: ['wixBiSession'], selectors: ['[data-wix-site-id]'], resourceTokens: ['static.parastorage.com/', 'wixstatic.com/'], generatorTokens: ['wix.com'] },
    { name: 'Squarespace', category: 'CMS', resourceTokens: ['static1.squarespace.com/'], generatorTokens: ['squarespace'] },
    { name: 'Webflow', category: 'CMS', selectors: ['[data-wf-domain]'], resourceTokens: ['website-files.com/', 'webflow.com/'], generatorTokens: ['webflow'] },
    { name: 'Vercel Web Analytics', category: 'Analytics', resourceTokens: ['/_vercel/insights/', 'va.vercel-scripts.com/'] },
    { name: 'Netlify', category: 'Infrastructure', resourceTokens: ['/.netlify/'] },
    { name: 'Cloudflare CDN', category: 'Infrastructure', resourceTokens: ['cdnjs.cloudflare.com/', 'static.cloudflareinsights.com/'] },
    { name: 'Amazon CloudFront', category: 'Infrastructure', resourceTokens: ['.cloudfront.net/'] },
  ]

  const resources = [
    ...Array.from(document.querySelectorAll<HTMLScriptElement>('script[src]'), (script) => ({ kind: 'Script', url: script.src })),
    ...Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"][href]'), (link) => ({ kind: 'Stylesheet', url: link.href })),
    ...Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="modulepreload"][href]'), (link) => ({ kind: 'Module preload', url: link.href })),
  ]
  const knownResourceUrls = new Set(resources.map((resource) => resource.url))
  for (const entry of performance.getEntriesByType('resource')) {
    const resource = entry as PerformanceResourceTiming
    if (knownResourceUrls.has(resource.name)) continue
    knownResourceUrls.add(resource.name)
    resources.push({ kind: 'Loaded page resource', url: resource.name })
  }

  const runtimeMarkers = new Set<string>()
  const pageElements = document.querySelectorAll('*')
  const elementLimit = Math.min(pageElements.length, 400)
  for (let index = 0; index < elementLimit; index += 1) {
    const element = pageElements[index]
    for (const property of Object.keys(element)) {
      if (property.startsWith('__reactFiber$') || property.startsWith('__reactProps$') || property.startsWith('__reactContainer$')) runtimeMarkers.add('React')
      if (property === '__vue__' || property === '__vue_app__') runtimeMarkers.add('Vue.js')
    }
    if (runtimeMarkers.has('React') && runtimeMarkers.has('Vue.js')) break
  }

  const generator = document.querySelector<HTMLMetaElement>('meta[name="generator" i]')?.content.toLowerCase() ?? ''
  const detections: TechnologyDetection[] = []

  for (const signature of signatures) {
    const evidence = new Set<string>()

    for (const globalName of signature.globals ?? []) {
      const value = Reflect.get(window, globalName)
      if (value !== undefined && value !== null) evidence.add(`JavaScript global window.${globalName} is present.`)
    }

    if (runtimeMarkers.has(signature.name)) evidence.add(`Mounted page elements contain ${signature.name} runtime markers.`)

    for (const selector of signature.selectors ?? []) {
      if (document.querySelector(selector)) evidence.add(`Page contains the recognizable ${selector} DOM marker.`)
    }

    if (signature.generatorTokens?.some((token) => generator.includes(token))) {
      evidence.add(`The page's generator metadata identifies ${signature.name}.`)
    }

    for (const token of signature.resourceTokens ?? []) {
      const matchingResource = resources.find((resource) => resource.url.toLowerCase().includes(token))
      if (matchingResource) evidence.add(`${matchingResource.kind} loaded from ${describeResource(matchingResource.url)}.`)
    }

    if (evidence.size > 0) {
      detections.push({ name: signature.name, category: signature.category, evidence: Array.from(evidence) })
    }
  }

  const categoryOrder: StackCategory[] = ['Frameworks', 'Libraries', 'Analytics', 'CMS', 'Infrastructure']
  return detections.sort((left, right) => categoryOrder.indexOf(left.category) - categoryOrder.indexOf(right.category) || left.name.localeCompare(right.name))
}
