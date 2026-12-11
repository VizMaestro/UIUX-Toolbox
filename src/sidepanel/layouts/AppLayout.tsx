import type { ReactNode } from 'react'
import { ToolboxMark } from '../components/ToolboxMark'

interface AppLayoutProps {
  children: ReactNode
  currentPage: 'home' | 'dev-toolbox' | 'css-unit-converter' | 'pixel-inspector' | 'font-finder' | 'stack-detector'
  onNavigate: (page: 'home' | 'dev-toolbox') => void
}

export function AppLayout({ children, currentPage, onNavigate }: AppLayoutProps) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <ToolboxMark />
        <span className="wordmark">UIUX Toolbox</span>
        <span className="version">0.1.0</span>
      </header>
      <nav className="primary-nav" aria-label="Main navigation">
        <button className={currentPage === 'home' ? 'nav-link active' : 'nav-link'} onClick={() => onNavigate('home')}>Home</button>
        <button className={currentPage !== 'home' ? 'nav-link active' : 'nav-link'} onClick={() => onNavigate('dev-toolbox')}>Dev Toolbox</button>
      </nav>
      <main>{children}</main>
      <footer className="app-footer">A little more room to make great work.</footer>
    </div>
  )
}
