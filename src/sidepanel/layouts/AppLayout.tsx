import type { ReactNode } from 'react'
import { ToolboxMark } from '../components/ToolboxMark'

interface AppLayoutProps {
  children: ReactNode
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <ToolboxMark />
        <span className="wordmark">UIUX Toolbox</span>
        <span className="version">0.1.0</span>
      </header>
      <main>{children}</main>
      <footer className="app-footer">A little more room to make great work.</footer>
    </div>
  )
}
