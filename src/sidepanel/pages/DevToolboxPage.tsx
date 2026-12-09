import { useState } from 'react'
import { convertCssUnit, type CssUnit } from '../utils/cssUnits'

const units: CssUnit[] = ['px', 'rem', 'em']

interface DevToolboxPageProps {
  showConverter?: boolean
  onOpenConverter?: () => void
  onBack?: () => void
}

export function DevToolboxPage({ showConverter = false, onOpenConverter, onBack }: DevToolboxPageProps) {
  if (showConverter) return <CssUnitConverter onBack={onBack} />

  return (
    <section className="toolbox-page" aria-labelledby="dev-toolbox-title">
      <p className="eyebrow">DEVELOPER TOOLS</p>
      <h1 id="dev-toolbox-title" className="page-title">Dev Toolbox</h1>
      <p className="page-intro">Small utilities for everyday frontend work.</p>
      <button className="tool-card" onClick={onOpenConverter}>
        <span className="tool-icon" aria-hidden="true">↔</span>
        <span className="tool-card-copy"><strong>CSS Unit Converter</strong><span>Convert px, rem, and em values.</span></span>
        <span className="tool-arrow" aria-hidden="true">→</span>
      </button>
    </section>
  )
}

function CssUnitConverter({ onBack }: { onBack?: () => void }) {
  const [value, setValue] = useState('32')
  const [fromUnit, setFromUnit] = useState<CssUnit>('px')
  const [toUnit, setToUnit] = useState<CssUnit>('rem')
  const [baseSize, setBaseSize] = useState('16')

  const numericValue = value.trim() === '' ? null : Number(value)
  const numericBase = baseSize.trim() === '' ? null : Number(baseSize)
  let error = ''

  if (numericValue === null) error = 'Enter a value to convert.'
  else if (!Number.isFinite(numericValue)) error = 'Enter a valid numeric value.'
  else if (numericValue < 0) error = 'Value cannot be negative.'
  else if (numericBase === null || !Number.isFinite(numericBase) || numericBase <= 0) error = 'Base font size must be a number greater than 0.'

  const result = !error && numericValue !== null && numericBase !== null
    ? convertCssUnit(numericValue, fromUnit, toUnit, numericBase)
    : null

  return (
    <section className="converter-page" aria-labelledby="converter-title">
      <button className="back-link" onClick={onBack}><span aria-hidden="true">←</span> Dev Toolbox</button>
      <p className="eyebrow">CSS UTILITIES</p>
      <h1 id="converter-title" className="page-title">Unit Converter</h1>
      <p className="page-intro">Convert between pixels, rems, and ems.</p>

      <div className="converter-card">
        <label className="field-label" htmlFor="css-value">Value</label>
        <div className="value-row">
          <input id="css-value" className="text-input value-input" type="text" inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? 'converter-error' : undefined} />
          <select aria-label="Source unit" className="select-input" value={fromUnit} onChange={(event) => setFromUnit(event.target.value as CssUnit)}>
            {units.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
          </select>
        </div>

        <div className="swap-row" aria-hidden="true"><span />↓<span /></div>

        <label className="field-label" htmlFor="target-unit">Convert to</label>
        <div className="result-row">
          <output className="result-value" aria-live="polite">{result ?? '—'}</output>
          <select id="target-unit" aria-label="Target unit" className="select-input" value={toUnit} onChange={(event) => setToUnit(event.target.value as CssUnit)}>
            {units.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
          </select>
        </div>

        <label className="field-label base-label" htmlFor="base-size">Base font size <span>(px)</span></label>
        <input id="base-size" className="text-input base-input" type="text" inputMode="decimal" value={baseSize} onChange={(event) => setBaseSize(event.target.value)} aria-invalid={Boolean(error && (numericBase === null || !Number.isFinite(numericBase) || numericBase <= 0))} />
        <p className="helper-text">Used for both rem and em conversions.</p>
        {error && <p className="error-message" id="converter-error" role="alert">{error}</p>}
      </div>

      <p className="converter-tip">Tip: rem and em use the same base size here.</p>
    </section>
  )
}
