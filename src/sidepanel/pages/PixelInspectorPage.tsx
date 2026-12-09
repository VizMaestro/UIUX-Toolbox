import { useRef, useState } from 'react'
import { cancelActiveTabInspection, inspectActiveTab, type BoxEdges, type PixelInspection } from '../utils/pixelInspector'

interface PixelInspectorPageProps {
  onBack?: () => void
}

export function PixelInspectorPage({ onBack }: PixelInspectorPageProps) {
  const [isInspecting, setIsInspecting] = useState(false)
  const [canCancel, setCanCancel] = useState(false)
  const [inspection, setInspection] = useState<PixelInspection | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const inspectionTabId = useRef<number | null>(null)

  async function startInspection() {
    setIsInspecting(true)
    setCanCancel(false)
    setInspection(null)
    inspectionTabId.current = null
    setMessage('Move to the webpage, hover an element, then click it. Press Escape or Cancel here to stop.')
    setError('')

    try {
      const outcome = await inspectActiveTab((tabId) => {
        inspectionTabId.current = tabId
        setCanCancel(true)
      })
      if (outcome.status === 'cancelled') {
        setMessage('Inspection cancelled. Start again whenever you’re ready.')
      } else {
        setInspection(outcome.inspection)
        setMessage('Element selected. Start again to inspect another element.')
      }
    } catch {
      setMessage('')
      setError('Chrome does not allow inspection on this page. Try a normal webpage; Chrome pages, the Web Store, and some PDF or local pages are restricted.')
    } finally {
      inspectionTabId.current = null
      setCanCancel(false)
      setIsInspecting(false)
    }
  }

  async function cancelInspection() {
    const tabId = inspectionTabId.current
    if (tabId === null) return
    try {
      await cancelActiveTabInspection(tabId)
    } catch {
      setError('Could not cancel from the side panel. Press Escape on the webpage to stop inspection.')
    }
  }

  return (
    <section className="pixel-inspector-page" aria-labelledby="pixel-inspector-title">
      <button className="back-link" onClick={onBack}><span aria-hidden="true">←</span> Dev Toolbox</button>
      <p className="eyebrow">WEBPAGE TOOLS</p>
      <h1 id="pixel-inspector-title" className="page-title">Pixel Inspector</h1>
      <p className="page-intro">Pick an element on the current tab to inspect its layout measurements.</p>

      <div className="inspector-card">
        <div className="inspector-actions">
          <button className="primary-button inspector-start" onClick={() => void startInspection()} disabled={isInspecting}>
            {isInspecting ? 'Inspection active…' : 'Start inspecting this tab'}
            <span aria-hidden="true">{isInspecting ? '···' : '↗'}</span>
          </button>
          {isInspecting && <button className="inspector-cancel" onClick={() => void cancelInspection()} disabled={!canCancel}>Cancel</button>}
        </div>
        <p className="inspector-help" role="status" aria-live="polite">
          {message || 'Inspection starts only when you press the button.'}
        </p>
        {error && <p className="error-message" role="alert">{error}</p>}
      </div>

      {inspection && <InspectionResult inspection={inspection} />}
    </section>
  )
}

function InspectionResult({ inspection }: { inspection: PixelInspection }) {
  const selector = `${inspection.tagName}${inspection.id ? `#${inspection.id}` : ''}${inspection.className ? `.${inspection.className.trim().split(/\s+/).join('.')}` : ''}`

  return (
    <section className="inspection-result" aria-labelledby="inspection-result-title" aria-live="polite">
      <h2 id="inspection-result-title">Selected element</h2>
      <code className="element-selector">{selector}</code>

      <div className="measurement-grid">
        <Measurement label="Width" value={inspection.width} />
        <Measurement label="Height" value={inspection.height} />
        <Measurement label="X position" value={inspection.x} />
        <Measurement label="Y position" value={inspection.y} />
      </div>

      <BoxModel title="Padding" edges={inspection.padding} />
      <BoxModel title="Border" edges={inspection.border} />
      <BoxModel title="Margin" edges={inspection.margin} />
    </section>
  )
}

function Measurement({ label, value }: { label: string; value: number }) {
  return (
    <div className="measurement-item">
      <span>{label}</span>
      <strong>{formatPx(value)}</strong>
    </div>
  )
}

function BoxModel({ title, edges }: { title: string; edges: BoxEdges }) {
  return (
    <section className="box-model-group" aria-label={`${title} measurements`}>
      <h3>{title}</h3>
      <dl>
        <div><dt>Top</dt><dd>{edges.top}</dd></div>
        <div><dt>Right</dt><dd>{edges.right}</dd></div>
        <div><dt>Bottom</dt><dd>{edges.bottom}</dd></div>
        <div><dt>Left</dt><dd>{edges.left}</dd></div>
      </dl>
    </section>
  )
}

function formatPx(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(2)} px`
}
