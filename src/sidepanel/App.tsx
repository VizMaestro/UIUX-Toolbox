import { AppLayout } from './layouts/AppLayout'
import { DevToolboxPage } from './pages/DevToolboxPage'
import { WelcomePage } from './pages/WelcomePage'
import { useState } from 'react'
import { FontFinderPage } from './pages/FontFinderPage'

export default function App() {
  const [page, setPage] = useState<'home' | 'dev-toolbox' | 'css-unit-converter' | 'pixel-inspector' | 'font-finder'>('home')

  return (
    <AppLayout currentPage={page} onNavigate={(nextPage) => setPage(nextPage)}>
      {page === 'home' && <WelcomePage onOpenDevToolbox={() => setPage('dev-toolbox')} />}
      {page === 'dev-toolbox' && <DevToolboxPage onOpenConverter={() => setPage('css-unit-converter')} onOpenPixelInspector={() => setPage('pixel-inspector')} onOpenFontFinder={() => setPage('font-finder')} />}
      {page === 'css-unit-converter' && <DevToolboxPage showConverter onBack={() => setPage('dev-toolbox')} />}
      {page === 'pixel-inspector' && <DevToolboxPage showPixelInspector onBack={() => setPage('dev-toolbox')} />}
      {page === 'font-finder' && <FontFinderPage onBack={() => setPage('dev-toolbox')} />}
    </AppLayout>
  )
}
