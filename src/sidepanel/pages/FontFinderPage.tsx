import { useState, type CSSProperties } from 'react'
import { createTheme, List, ListItemButton, ListItemText, MenuItem, TextField, ThemeProvider } from '@mui/material'
import { groupFontStacks, scanActivePageFonts, splitFontFamilyNames, type FontFamilyGroup, type FontStackResult } from '../utils/fontFinder'

const sampleText = 'Sphinx of black quartz, judge my vow.'
const materialTheme = createTheme({
  typography: { fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  palette: { primary: { main: '#59641d' }, error: { main: '#a63f32' } },
  shape: { borderRadius: 9 },
  components: {
    MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
    MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: '#fbfbf9' }, input: { fontSize: 12 } } },
    MuiInputLabel: { styleOverrides: { root: { fontSize: 11 } } },
    MuiMenuItem: { styleOverrides: { root: { minHeight: 38, fontSize: 13 } } },
  },
})

interface FontFinderPageProps {
  onBack?: () => void
}

export function FontFinderPage({ onBack }: FontFinderPageProps) {
  const [results, setResults] = useState<FontStackResult[]>([])
  const [selectedFamily, setSelectedFamily] = useState('')
  const [selectedStack, setSelectedStack] = useState('')
  const [selectedSize, setSelectedSize] = useState('')
  const [selectedWeight, setSelectedWeight] = useState('')
  const [selectedStyle, setSelectedStyle] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const families = groupFontStacks(results)
  const selected = families.find((family) => family.primaryFamily.toLowerCase() === selectedFamily.toLowerCase()) ?? families[0] ?? null
  const selectedStackResult = selected?.stacks.find((stack) => stack.fontFamily === selectedStack) ?? selected?.stacks[0] ?? null
  const fallbackFamilies = selectedStackResult
    ? Array.from(new Set(splitFontFamilyNames(selectedStackResult.fontFamily).slice(1)))
    : []
  const fontSize = selectedStackResult?.fontSizes.includes(selectedSize) ? selectedSize : selectedStackResult?.fontSizes[0] ?? ''
  const fontWeight = selectedStackResult?.fontWeights.includes(selectedWeight) ? selectedWeight : selectedStackResult?.fontWeights[0] ?? ''
  const fontStyle = selectedStackResult?.fontStyles.includes(selectedStyle) ? selectedStyle : selectedStackResult?.fontStyles[0] ?? ''

  async function scan() {
    setIsScanning(true)
    setError('')
    setStatus('')
    try {
      const fonts = await scanActivePageFonts()
      setResults(fonts)
      const firstFamily = groupFontStacks(fonts)[0]
      const firstStack = firstFamily?.stacks[0]
      setSelectedFamily(firstFamily?.primaryFamily ?? '')
      setSelectedStack(firstStack?.fontFamily ?? '')
      setSelectedSize(firstStack?.fontSizes[0] ?? '')
      setSelectedWeight(firstStack?.fontWeights[0] ?? '')
      setSelectedStyle(firstStack?.fontStyles[0] ?? '')
      const familyCount = groupFontStacks(fonts).length
      setStatus(familyCount ? `Found ${familyCount} unique preferred font ${familyCount === 1 ? 'family' : 'families'} in visible text.` : 'No visible text-bearing elements were found in the current viewport.')
    } catch (scanError) {
      const reason = scanError instanceof Error ? scanError.message : String(scanError)
      setError(/cannot access|cannot be accessed|restricted|not allowed|receiving end|no tab with id/i.test(reason)
        ? 'Chrome cannot scan this page. Chrome pages, the Web Store, PDFs, local files, and some protected pages are restricted.'
        : reason)
    } finally {
      setIsScanning(false)
    }
  }

  function selectFont(family: FontFamilyGroup) {
    const firstStack = family.stacks[0]
    setSelectedFamily(family.primaryFamily)
    setSelectedStack(firstStack?.fontFamily ?? '')
    setSelectedSize(firstStack?.fontSizes[0] ?? '')
    setSelectedWeight(firstStack?.fontWeights[0] ?? '')
    setSelectedStyle(firstStack?.fontStyles[0] ?? '')
    setStatus('')
  }

  function selectStack(stack: FontStackResult) {
    setSelectedStack(stack.fontFamily)
    setSelectedSize(stack.fontSizes[0] ?? '')
    setSelectedWeight(stack.fontWeights[0] ?? '')
    setSelectedStyle(stack.fontStyles[0] ?? '')
    setStatus('')
  }

  async function copyCss() {
    if (!selectedStackResult) return
    const css = [
      `font-family: ${selectedStackResult.fontFamily};`,
      `font-size: ${fontSize};`,
      `font-weight: ${fontWeight};`,
      `font-style: ${fontStyle};`,
    ].join('\n')
    try {
      await navigator.clipboard.writeText(css)
      setStatus('Typography CSS copied to the clipboard.')
    } catch {
      setStatus('Could not copy CSS. Check clipboard access and try again.')
    }
  }

  return (
    <ThemeProvider theme={materialTheme}>
    <section className="font-finder-page" aria-labelledby="font-finder-title">
      <button className="back-link" onClick={onBack}><span aria-hidden="true">←</span> Dev Toolbox</button>
      <p className="eyebrow">WEBPAGE TYPOGRAPHY</p>
      <h1 id="font-finder-title" className="page-title">Font Finder</h1>
      <p className="page-intro">See each preferred font family once and review the browser’s fallback order.</p>

      <div className="font-finder-card">
        <button className="primary-button font-scan-button" onClick={() => void scan()} disabled={isScanning}>
          {isScanning ? 'Scanning this page…' : results.length ? 'Rescan this page' : 'Scan this page'}
          <span aria-hidden="true">{isScanning ? '…' : '↗'}</span>
        </button>
        <p className="font-finder-help" role="status" aria-live="polite">Scanning starts only when you press the button. Only typography properties and element counts are read; page text is not collected.</p>
        {error && <p className="error-message" role="alert">{error}</p>}
      </div>

      {status && <p className="font-finder-status" role="status" aria-live="polite">{status}</p>}

      {families.length > 0 && <section className="font-results" aria-labelledby="font-results-title">
        <h2 id="font-results-title">Font families <span>({families.length})</span></h2>
        <List className="font-result-list" aria-label="Unique primary font families found" disablePadding>
          {families.map((family) => (
            <ListItemButton
              className="font-result-item"
              key={family.primaryFamily}
              selected={selected?.primaryFamily === family.primaryFamily}
              onClick={() => selectFont(family)}
              aria-pressed={selected?.primaryFamily === family.primaryFamily}
            >
              <ListItemText
                primary={family.primaryFamily}
                secondary={`${family.elementCount} ${family.elementCount === 1 ? 'element' : 'elements'} · ${family.stacks.length} fallback ${family.stacks.length === 1 ? 'list' : 'lists'} · Sizes ${family.fontSizes.join(', ')} · Weights ${family.fontWeights.join(', ')} · Styles ${family.fontStyles.join(', ')}`}
                slotProps={{ primary: { className: 'font-result-family' }, secondary: { className: 'font-result-meta' } }}
              />
            </ListItemButton>
          ))}
        </List>
      </section>}

      {selected && selectedStackResult && <section className="font-details" aria-labelledby="font-details-title">
        <div className="font-details-heading">
          <h2 id="font-details-title">Typography details</h2>
          <button className="copy-css-button" onClick={() => void copyCss()}>Copy CSS</button>
        </div>
        <p className="font-stack-label">Preferred family · {selected.stacks.length} font {selected.stacks.length === 1 ? 'list' : 'lists'}</p>
        <code className="font-stack-value">{selected.primaryFamily}</code>
        <div className="font-stack-select">
          <TextField select label="Page font list" value={selectedStackResult.fontFamily} onChange={(event) => {
            const stack = selected.stacks.find((item) => item.fontFamily === event.target.value)
            if (stack) selectStack(stack)
          }}>
            {selected.stacks.map((stack, index) => <MenuItem key={stack.fontFamily} value={stack.fontFamily}>Variant {index + 1} · {stack.elementCount} {stack.elementCount === 1 ? 'element' : 'elements'}</MenuItem>)}
          </TextField>
        </div>
        <div className="font-fallbacks">
          <p>When unavailable, the browser tries:</p>
          {fallbackFamilies.length > 0
            ? <ol>{fallbackFamilies.map((family, index) => <li key={`${index}-${family}`}><span>{family}</span><span className="fallback-label">Fallback {index + 1}</span></li>)}</ol>
            : <span className="no-fallbacks">No fallback families are listed.</span>}
        </div>
        <div className="font-variant-fields">
          <FontOption label="Font size" value={fontSize} options={selectedStackResult.fontSizes} onChange={setSelectedSize} />
          <FontOption label="Weight" value={fontWeight} options={selectedStackResult.fontWeights} onChange={setSelectedWeight} />
          <FontOption label="Style" value={fontStyle} options={selectedStackResult.fontStyles} onChange={setSelectedStyle} />
        </div>
        <div className="font-preview" style={{ fontFamily: selectedStackResult.fontFamily, fontSize, fontWeight, fontStyle } as CSSProperties}>
          <span className="font-preview-label">Sample preview</span>
          <span>{sampleText}</span>
        </div>
        <p className="font-finder-note">This is the page’s CSS order, not a report of the exact font rendered. The browser may use later choices when an earlier font is unavailable or lacks a character.</p>
      </section>}
    </section>
    </ThemeProvider>
  )
}

function FontOption({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <TextField select label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
    </TextField>
  )
}
