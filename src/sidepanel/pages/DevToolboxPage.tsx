import { useEffect, useState } from 'react'
import { createTheme, IconButton, ListSubheader, MenuItem, TextField, ThemeProvider, Tooltip } from '@mui/material'
import { PixelInspectorPage } from './PixelInspectorPage'
import { convertCssUnit, cssUnits, type CssUnit, type CssUnitContext } from '../utils/cssUnits'

interface DevToolboxPageProps {
  showConverter?: boolean
  showPixelInspector?: boolean
  onOpenConverter?: () => void
  onOpenPixelInspector?: () => void
  onOpenFontFinder?: () => void
  onOpenStackDetector?: () => void
  onBack?: () => void
}

const materialTheme = createTheme({
  typography: { fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  palette: { primary: { main: '#59641d' }, error: { main: '#a63f32' } },
  shape: { borderRadius: 9 },
  components: {
    MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
    MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: '#fbfbf9' }, input: { fontSize: 13 } } },
    MuiInputLabel: { styleOverrides: { root: { fontSize: 12 } } },
    MuiMenuItem: { styleOverrides: { root: { minHeight: 38, fontSize: 13 } } },
    MuiIconButton: { styleOverrides: { root: { border: '1px solid #e4e5df', backgroundColor: '#fff' } } },
  },
})

export function DevToolboxPage({ showConverter = false, showPixelInspector = false, onOpenConverter, onOpenPixelInspector, onOpenFontFinder, onOpenStackDetector, onBack }: DevToolboxPageProps) {
  if (showConverter) return <CssUnitConverter onBack={onBack} />
  if (showPixelInspector) return <PixelInspectorPage onBack={onBack} />

  return (
    <section className="toolbox-page" aria-labelledby="dev-toolbox-title">
      <p className="eyebrow">DEVELOPER TOOLS</p>
      <h1 id="dev-toolbox-title" className="page-title">Dev Toolbox</h1>
      <p className="page-intro">Small utilities for everyday frontend work.</p>
      <button className="tool-card" onClick={onOpenConverter}>
        <span className="tool-icon" aria-hidden="true">↔</span>
        <span className="tool-card-copy"><strong>CSS Unit Converter</strong><span>Translate design values into CSS lengths.</span></span>
        <span className="tool-arrow" aria-hidden="true">→</span>
      </button>
      <button className="tool-card" onClick={onOpenPixelInspector}>
        <span className="tool-icon inspector-icon" aria-hidden="true">⊙</span>
        <span className="tool-card-copy"><strong>Pixel Inspector</strong><span>Measure an element on the active tab.</span></span>
        <span className="tool-arrow" aria-hidden="true">→</span>
      </button>
      <button className="tool-card" onClick={onOpenFontFinder}>
        <span className="tool-icon font-icon" aria-hidden="true">Aa</span>
        <span className="tool-card-copy"><strong>Font Finder</strong><span>Find typography used on the active page.</span></span>
        <span className="tool-arrow" aria-hidden="true">→</span>
      </button>
      <button className="tool-card" onClick={onOpenStackDetector}>
        <span className="tool-icon stack-icon" aria-hidden="true">⌘</span>
        <span className="tool-card-copy"><strong>Stack Detector</strong><span>Find technologies used by the active page.</span></span>
        <span className="tool-arrow" aria-hidden="true">→</span>
      </button>
    </section>
  )
}

function CssUnitConverter({ onBack }: { onBack?: () => void }) {
  const [inputValue, setInputValue] = useState('32')
  const [inputSide, setInputSide] = useState<'source' | 'target'>('source')
  const [fromUnit, setFromUnit] = useState<CssUnit>('px')
  const [toUnit, setToUnit] = useState<CssUnit>('rem')
  const [contextText, setContextText] = useState({
    rootFontSizePx: '16',
    elementFontSizePx: '16',
    percentReferencePx: '',
    viewportWidthPx: '',
    viewportHeightPx: '',
  })
  const [contextOpen, setContextOpen] = useState(false)

  const numericValue = inputValue.trim() === '' ? null : Number(inputValue)
  const valueError = numericValue === null
    ? 'Enter a value to convert.'
    : !Number.isFinite(numericValue)
      ? 'Enter a valid numeric value.'
      : numericValue < 0
        ? 'Value cannot be negative.'
        : ''

  const context = Object.fromEntries(
    Object.entries(contextText).map(([key, text]) => [key, text.trim() === '' ? null : Number(text)]),
  ) as Record<keyof CssUnitContext, number | null>

  const requiredContext = new Set<keyof CssUnitContext>()
  for (const unit of [fromUnit, toUnit]) {
    if (unit === 'rem') requiredContext.add('rootFontSizePx')
    if (unit === 'em') requiredContext.add('elementFontSizePx')
    if (unit === '%') requiredContext.add('percentReferencePx')
    if (unit === 'vw') requiredContext.add('viewportWidthPx')
    if (unit === 'vh') requiredContext.add('viewportHeightPx')
    if (unit === 'vmin' || unit === 'vmax') {
      requiredContext.add('viewportWidthPx')
      requiredContext.add('viewportHeightPx')
    }
  }

  const missingContext = [...requiredContext].some((key) => isContextInvalid(key, context, true))
  useEffect(() => {
    if (missingContext) setContextOpen(true)
  }, [missingContext])

  let error = valueError
  if (!error) {
    const badContext = [...requiredContext].find((key) => {
      const item = context[key]
      return item === null || !Number.isFinite(item) || item <= 0
    })
    if (badContext) error = `Enter a number greater than 0 for ${contextLabel[badContext]}.`
  }

  const inputUnit = inputSide === 'source' ? fromUnit : toUnit
  const outputUnit = inputSide === 'source' ? toUnit : fromUnit
  const convertedValue = !error && numericValue !== null
    ? convertCssUnit(numericValue, inputUnit, outputUnit, context as CssUnitContext)
    : null
  const convertedText = convertedValue === null ? '' : formatNumber(convertedValue)
  const sourceText = inputSide === 'source' ? inputValue : convertedText
  const targetText = inputSide === 'target' ? inputValue : convertedText

  function updateContext(key: keyof CssUnitContext, text: string) {
    setContextText((previous) => ({ ...previous, [key]: text }))
  }

  function flipConversion() {
    setFromUnit(toUnit)
    setToUnit(fromUnit)
    if (convertedText !== '') setInputValue(targetText)
    setInputSide('source')
  }

  function updateValue(side: 'source' | 'target', text: string) {
    setInputSide(side)
    setInputValue(text)
  }

  return (
    <ThemeProvider theme={materialTheme}>
      <section className="converter-page" aria-labelledby="converter-title">
        <button className="back-link" onClick={onBack}><span aria-hidden="true">←</span> Dev Toolbox</button>
        <p className="eyebrow">FIGMA ↔ CSS</p>
        <h1 id="converter-title" className="page-title">Unit Converter</h1>
        <p className="page-intro">Translate Figma measurements to CSS and back.</p>

        <div className="converter-card">
          <div className="unit-card-label">Source</div>
          <div className="unit-pair">
            <TextField
              label="Value"
              value={sourceText}
              onChange={(event) => updateValue('source', event.target.value)}
              slotProps={{ htmlInput: { inputMode: 'decimal', 'aria-label': 'Source value', 'aria-invalid': inputSide === 'source' && Boolean(valueError), 'aria-describedby': inputSide === 'source' && valueError ? 'converter-error' : undefined } }}
              error={inputSide === 'source' && Boolean(valueError)}
            />
            <UnitSelect label="Source unit" value={fromUnit} onChange={setFromUnit} />
          </div>

          <div className="swap-control">
            <span />
            <Tooltip title="Swap source and target values and units">
              <IconButton aria-label="Swap source and target values and units" onClick={flipConversion} disabled={Boolean(error)} size="small">
                <svg className="swap-arrows" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 7h13m0 0-4-4m4 4-4 4M17 17H4m0 0 4 4m-4-4 4-4" /></svg>
              </IconButton>
            </Tooltip>
            <span />
          </div>

          <div className="unit-card-label target-label">Target</div>
          <div className="unit-pair target-pair">
            <TextField
              label="Value"
              value={targetText}
              onChange={(event) => updateValue('target', event.target.value)}
              slotProps={{ htmlInput: { inputMode: 'decimal', 'aria-label': 'Target value', 'aria-invalid': inputSide === 'target' && Boolean(valueError), 'aria-describedby': inputSide === 'target' && valueError ? 'converter-error' : undefined, 'aria-live': 'polite' } }}
              error={inputSide === 'target' && Boolean(valueError)}
            />
            <UnitSelect label="Target unit" value={toUnit} onChange={setToUnit} />
          </div>

          {error && <p className="error-message" id="converter-error" role="alert">{error}</p>}

          <details className="context-disclosure" open={contextOpen} onToggle={(event) => setContextOpen(event.currentTarget.open)}>
            <summary>
              <span className="context-summary-title">Conversion context</span>
              <span className="context-summary-note">{missingContext ? 'Needed for this conversion' : 'Defaults: root 16 px · element 16 px'}</span>
            </summary>
            <div className="context-grid">
              <ContextField label="Root font size" unitKey="rootFontSizePx" value={contextText.rootFontSizePx} onChange={updateContext} error={isContextInvalid('rootFontSizePx', context, requiredContext.has('rootFontSizePx'))} />
              <ContextField label="Element font size" unitKey="elementFontSizePx" value={contextText.elementFontSizePx} onChange={updateContext} error={isContextInvalid('elementFontSizePx', context, requiredContext.has('elementFontSizePx'))} />
              <ContextField label="% reference size" unitKey="percentReferencePx" value={contextText.percentReferencePx} onChange={updateContext} error={isContextInvalid('percentReferencePx', context, requiredContext.has('percentReferencePx'))} />
              <ContextField label="Viewport width" unitKey="viewportWidthPx" value={contextText.viewportWidthPx} onChange={updateContext} error={isContextInvalid('viewportWidthPx', context, requiredContext.has('viewportWidthPx'))} />
              <ContextField label="Viewport height" unitKey="viewportHeightPx" value={contextText.viewportHeightPx} onChange={updateContext} error={isContextInvalid('viewportHeightPx', context, requiredContext.has('viewportHeightPx'))} />
            </div>
            <p className="helper-text">All context values are in px. % depends on the CSS property and its containing block.</p>
          </details>
        </div>

        <p className="converter-tip">Physical units use the CSS standard ratio of 96 px per inch. Viewport and % results need the matching design or layout size.</p>
      </section>
    </ThemeProvider>
  )
}

const contextLabel: Record<keyof CssUnitContext, string> = {
  rootFontSizePx: 'root font size',
  elementFontSizePx: 'element font size',
  percentReferencePx: '% reference size',
  viewportWidthPx: 'viewport width',
  viewportHeightPx: 'viewport height',
}

function isContextInvalid(key: keyof CssUnitContext, context: Record<keyof CssUnitContext, number | null>, required = false): boolean {
  const value = context[key]
  return value === null ? required : (!Number.isFinite(value) || value <= 0)
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en', { maximumFractionDigits: 6 }).format(value)
}

function UnitSelect({ label, value, onChange }: { label: string; value: CssUnit; onChange: (unit: CssUnit) => void }) {
  return (
    <TextField select label={label} value={value} onChange={(event) => onChange(event.target.value as CssUnit)} slotProps={{ select: { renderValue: () => unitShortLabel(value) } }}>
      {['Common web units', 'Viewport units', 'Physical units'].map((group) => [
        <ListSubheader key={`${group}-heading`}>{group}</ListSubheader>,
        ...cssUnits.filter((unit) => unit.group === group).map((unit) => <MenuItem key={unit.value} value={unit.value}>{unit.label}</MenuItem>),
      ])}
    </TextField>
  )
}

function ContextField({
  label,
  unitKey,
  value,
  onChange,
  error,
}: {
  label: string
  unitKey: keyof CssUnitContext
  value: string
  onChange: (key: keyof CssUnitContext, value: string) => void
  error: boolean
}) {
  return (
    <TextField
      label={`${label} (px)`}
      value={value}
      onChange={(event) => onChange(unitKey, event.target.value)}
      slotProps={{ htmlInput: { inputMode: 'decimal', 'aria-label': `${label} in pixels` } }}
      error={error}
      helperText={error ? 'Enter a number greater than 0' : undefined}
    />
  )
}

function unitShortLabel(unit: CssUnit): string {
  return unit
}
