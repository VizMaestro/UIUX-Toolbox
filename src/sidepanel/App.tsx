import { AppLayout } from './layouts/AppLayout'
import { DevToolboxPage } from './pages/DevToolboxPage'
import { WelcomePage } from './pages/WelcomePage'
import { useState } from 'react'

export default function App() {
  const [page, setPage] = useState<'home' | 'dev-toolbox' | 'css-unit-converter' | 'pixel-inspector'>('home')

  return (
    <AppLayout currentPage={page} onNavigate={(nextPage) => setPage(nextPage)}>
      {page === 'home' && <WelcomePage onOpenDevToolbox={() => setPage('dev-toolbox')} />}
      {page === 'dev-toolbox' && <DevToolboxPage onOpenConverter={() => setPage('css-unit-converter')} onOpenPixelInspector={() => setPage('pixel-inspector')} />}
      {page === 'css-unit-converter' && <DevToolboxPage showConverter onBack={() => setPage('dev-toolbox')} />}
      {page === 'pixel-inspector' && <DevToolboxPage showPixelInspector onBack={() => setPage('dev-toolbox')} />}
    </AppLayout>
  )
}
