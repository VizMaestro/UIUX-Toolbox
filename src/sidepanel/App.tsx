import { AppLayout } from './layouts/AppLayout'
import { DevToolboxPage } from './pages/DevToolboxPage'
import { WelcomePage } from './pages/WelcomePage'
import { useState } from 'react'
import { FontFinderPage } from './pages/FontFinderPage'
import { StackDetectorPage } from './pages/StackDetectorPage'

export default function App() {
  const [page, setPage] = useState<'home' | 'dev-toolbox' | 'css-unit-converter' | 'pixel-inspector' | 'font-finder' | 'stack-detector'>('home')

  return (
    <AppLayout currentPage={page} onNavigate={(nextPage) => setPage(nextPage)}>
      {page === 'home' && <WelcomePage onOpenDevToolbox={() => setPage('dev-toolbox')} />}
      {page === 'dev-toolbox' && <DevToolboxPage onOpenConverter={() => setPage('css-unit-converter')} onOpenPixelInspector={() => setPage('pixel-inspector')} onOpenFontFinder={() => setPage('font-finder')} onOpenStackDetector={() => setPage('stack-detector')} />}
      {page === 'css-unit-converter' && <DevToolboxPage showConverter onBack={() => setPage('dev-toolbox')} />}
      {page === 'pixel-inspector' && <DevToolboxPage showPixelInspector onBack={() => setPage('dev-toolbox')} />}
      {page === 'font-finder' && <FontFinderPage onBack={() => setPage('dev-toolbox')} />}
      {page === 'stack-detector' && <StackDetectorPage onBack={() => setPage('dev-toolbox')} />}
    </AppLayout>
  )
}
