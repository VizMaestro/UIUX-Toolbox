import { useState } from 'react'
import { detectActiveTabStack, type StackCategory, type TechnologyDetection } from '../utils/stackDetector'

const categories: StackCategory[] = ['Frameworks', 'Libraries', 'Analytics', 'CMS', 'Infrastructure']

interface StackDetectorPageProps {
  onBack?: () => void
}

export function StackDetectorPage({ onBack }: StackDetectorPageProps) {
  const [detections, setDetections] = useState<TechnologyDetection[]>([])
  const [hasScanned, setHasScanned] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [error, setError] = useState('')

  async function scanPage() {
    setIsScanning(true)
    setError('')
    try {
      const results = await detectActiveTabStack()
      setDetections(results)
      setHasScanned(true)
    } catch (scanError) {
      const reason = scanError instanceof Error ? scanError.message : String(scanError)
      setError(/cannot access|cannot be accessed|restricted|not allowed|receiving end|no tab with id/i.test(reason)
        ? 'Chrome cannot inspect this page. Chrome pages, the Web Store, PDFs, local files, and some protected pages are restricted.'
        : reason)
      setHasScanned(false)
      setDetections([])
    } finally {
      setIsScanning(false)
    }
  }

  return (
    <section className="stack-detector-page" aria-labelledby="stack-detector-title">
      <button className="back-link" onClick={onBack}><span aria-hidden="true">←</span> Dev Toolbox</button>
      <p className="eyebrow">WEBPAGE TOOLS</p>
      <h1 id="stack-detector-title" className="page-title">Stack Detector</h1>
      <p className="page-intro">Identify technologies from public signals in the active page.</p>

      <div className="stack-detector-card">
        <button className="primary-button stack-scan-button" onClick={() => void scanPage()} disabled={isScanning}>
          {isScanning ? 'Scanning this page…' : hasScanned ? 'Rescan this page' : 'Scan this page'}
          <span aria-hidden="true">{isScanning ? '…' : '↗'}</span>
        </button>
        <p className="stack-detector-help" role="status" aria-live="polite">The scan starts only when you press the button. Page signals are checked locally and are not sent anywhere.</p>
        {error && <p className="error-message" role="alert">{error}</p>}
      </div>

      {hasScanned && detections.length === 0 && <div className="stack-empty-state" role="status">
        <strong>No recognizable signals detected</strong>
        <span>This does not mean the site has no framework. Production builds often hide or bundle markers; the detector can report only technologies that leave signals visible to the page scan.</span>
      </div>}

      {hasScanned && detections.length > 0 && <section className="stack-results" aria-label="Detected technologies">
        <p className="stack-result-count">Found {detections.length} supported {detections.length === 1 ? 'technology' : 'technologies'}.</p>
        {categories.map((category) => {
          const categoryDetections = detections.filter((detection) => detection.category === category)
          if (categoryDetections.length === 0) return null
          return (
            <section className="stack-category" key={category} aria-labelledby={`stack-category-${category}`}>
              <h2 id={`stack-category-${category}`}>{category}</h2>
              {categoryDetections.map((detection) => <TechnologyCard key={detection.name} detection={detection} />)}
            </section>
          )
        })}
      </section>}
    </section>
  )
}

function TechnologyCard({ detection }: { detection: TechnologyDetection }) {
  return (
    <article className="technology-card">
      <h3>{detection.name}</h3>
      <ul>
        {detection.evidence.map((evidence) => <li key={evidence}>{evidence}</li>)}
      </ul>
    </article>
  )
}
