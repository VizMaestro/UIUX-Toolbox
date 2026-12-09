import { useEffect, useRef, useState } from 'react'
import { cancelActiveTabInspection, getPixelInspectorTarget, inspectTab, type BoxEdges, type PixelInspection, type PixelInspectorRuntimeMessage, type PixelInspectorTarget } from '../utils/pixelInspector'
import { buildCssSnippet, getCssDeclarations } from '../utils/cssGrabber'

interface PixelInspectorPageProps {
  onBack?: () => void
}

export function PixelInspectorPage({ onBack }: PixelInspectorPageProps) {
  const [isInspecting, setIsInspecting] = useState(false)
  const [inspection, setInspection] = useState<PixelInspection | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [target, setTarget] = useState<PixelInspectorTarget | null>(null)
  const [targetLoaded, setTargetLoaded] = useState(false)
  const inspectionTabId = useRef<number | null>(null)
  const stopRequested = useRef(false)
  const activeTarget = useRef<PixelInspectorTarget | null>(null)

  async function finishInspection(reason: 'cancelled' | 'tab-switched' | 'failed') {
    activeTarget.current = null
    inspectionTabId.current = null
    setIsInspecting(false)

    if (reason === 'tab-switched') {
      setTarget(null)
      setInspection(null)
      setMessage('Inspection stopped because the active tab changed. Open UIUX Toolbox on the tab you want to inspect.')
    } else if (reason === 'cancelled') {
      setMessage('Inspection stopped. Turn it on again whenever you’re ready.')
    }

    await chrome.storage.session.remove('pixelInspectorActive').catch(() => undefined)
  }

  useEffect(() => {
    void getPixelInspectorTarget().then((inspectionTarget) => {
      setTarget(inspectionTarget)
      setTargetLoaded(true)
    }).catch(() => setTargetLoaded(true))
  }, [])

  useEffect(() => {
    const handleRuntimeMessage = (message: PixelInspectorRuntimeMessage) => {
      if (message.type === 'pixel-inspector:target') {
        setTarget(message.target)
        setTargetLoaded(true)
      } else if (message.type === 'pixel-inspector:update' && message.tabId === inspectionTabId.current) {
        setInspection(message.inspection)
      } else if (message.type === 'pixel-inspector:stopped' && message.tabId === inspectionTabId.current) {
        void finishInspection(message.reason)
      }
    }

    chrome.runtime.onMessage.addListener(handleRuntimeMessage)
    return () => chrome.runtime.onMessage.removeListener(handleRuntimeMessage)
  }, [])

  async function startInspection() {
    stopRequested.current = false
    setIsInspecting(true)
    setInspection(null)
    inspectionTabId.current = null
    setMessage('')
    setError('')

    try {
      if (!target) {
        throw new Error('Open UIUX Toolbox from its toolbar icon while the webpage you want to inspect is active.')
      }

      await chrome.storage.session.set({ pixelInspectorActive: target })
      if (stopRequested.current) {
        await chrome.storage.session.remove('pixelInspectorActive').catch(() => undefined)
        setIsInspecting(false)
        return
      }
      activeTarget.current = target
      setMessage('Hover to preview, then click an element to pin it without triggering page actions. Stop with the toggle or Escape.')
      await inspectTab(target.tabId, (tabId) => { inspectionTabId.current = tabId })
    } catch (inspectionError) {
      setMessage('')
      const reason = inspectionError instanceof Error ? inspectionError.message : String(inspectionError)
      setError(reason.startsWith('Open UIUX Toolbox')
        ? reason
        : /cannot access|cannot be accessed|restricted|not allowed/i.test(reason)
          ? 'Chrome blocked inspection on this page. Chrome pages, the Web Store, PDFs, local files, and some protected pages cannot be inspected.'
          : `Inspection could not start: ${reason}`)
      await finishInspection('failed')
    }
  }

  async function stopInspection() {
    const tabId = inspectionTabId.current ?? activeTarget.current?.tabId ?? null
    if (tabId === null) {
      stopRequested.current = true
      setIsInspecting(false)
      return
    }
    try {
      await cancelActiveTabInspection(tabId)
    } catch (stopError) {
      const reason = stopError instanceof Error ? stopError.message : String(stopError)
      setError(`Could not stop inspection from the panel: ${reason}`)
    }
  }

  return (
    <section className="pixel-inspector-page" aria-labelledby="pixel-inspector-title">
      <button className="back-link" onClick={onBack}><span aria-hidden="true">←</span> Dev Toolbox</button>
      <p className="eyebrow">WEBPAGE TOOLS</p>
      <h1 id="pixel-inspector-title" className="page-title">Pixel Inspector</h1>
      <p className="page-intro">Turn inspection on, then hover over elements to see their live layout measurements.</p>

      <div className="inspector-card">
        <div className="inspector-actions">
          <button className="primary-button inspector-start" onClick={() => void (isInspecting ? stopInspection() : startInspection())} disabled={!targetLoaded} aria-pressed={isInspecting}>
            {isInspecting ? 'Stop inspection' : 'Start inspecting this tab'}
            <span aria-hidden="true">{isInspecting ? '■' : '↗'}</span>
          </button>
        </div>
        <p className="inspector-help" role="status" aria-live="polite">
          {message || (targetLoaded && !target
            ? 'Open this panel from the UIUX Toolbox toolbar icon while the page you want to inspect is active.'
          : target
              ? 'Start inspection, then hover elements to inspect them. Click one to pin its measurements and block page actions. Tab switching stops inspection.'
              : 'Inspection starts only when you press the button.')}
        </p>
        {error && <p className="error-message" role="alert">{error}</p>}
      </div>

      {inspection && <InspectionResult inspection={inspection} />}
    </section>
  )
}

function InspectionResult({ inspection }: { inspection: PixelInspection }) {
  const selector = `${inspection.tagName}${inspection.id ? `#${inspection.id}` : ''}${inspection.className ? `.${inspection.className.trim().split(/\s+/).join('.')}` : ''}`
  const css = buildCssSnippet(inspection)
  const [copyMessage, setCopyMessage] = useState('')

  async function copyCss() {
    try {
      await navigator.clipboard.writeText(css)
      setCopyMessage('CSS copied. Paste it into the UIUX CSS Importer plugin in Figma to apply supported styles.')
    } catch {
      setCopyMessage('Could not copy CSS. Check clipboard access and try again.')
    }
  }

  return (
    <section className="inspection-result" aria-labelledby="inspection-result-title" aria-live="polite">
      <h2 id="inspection-result-title">{inspection.selected ? 'Selected element' : 'Hovered element'}</h2>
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
      <section className="css-grabber" aria-labelledby="css-grabber-title">
        <div className="css-grabber-heading">
          <h3 id="css-grabber-title">CSS Grabber</h3>
          <button className="copy-css-button" onClick={() => void copyCss()}>Copy CSS</button>
        </div>
        <p className="css-property-count">{getCssDeclarations(inspection).length} visual declarations</p>
        <p className="css-size-note">Dimensions are shown for reference; the Figma importer preserves layer size and position.</p>
        <pre><code>{css}</code></pre>
        <p className="copy-css-status" role="status" aria-live="polite">{copyMessage}</p>
        <p className="figma-handoff">To apply in Figma, run the UIUX CSS Importer plugin, paste this CSS into its field, and choose Apply to selection.</p>
      </section>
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
