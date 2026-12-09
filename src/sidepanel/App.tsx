import { AppLayout } from './layouts/AppLayout'
import { DevToolboxPage } from './pages/DevToolboxPage'
import { WelcomePage } from './pages/WelcomePage'
import { useState } from 'react'

export default function App() {
  const [page, setPage] = useState<'home' | 'dev-toolbox' | 'css-unit-converter'>('home')

  return (
    <AppLayout currentPage={page} onNavigate={setPage}>
      {page === 'home' && <WelcomePage onOpenDevToolbox={() => setPage('dev-toolbox')} />}
      {page === 'dev-toolbox' && <DevToolboxPage onOpenConverter={() => setPage('css-unit-converter')} />}
      {page === 'css-unit-converter' && <DevToolboxPage showConverter onBack={() => setPage('dev-toolbox')} />}
    </AppLayout>
  )
}
