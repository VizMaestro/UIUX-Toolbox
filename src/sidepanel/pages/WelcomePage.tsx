export function WelcomePage({ onOpenDevToolbox }: { onOpenDevToolbox: () => void }) {
  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <p className="eyebrow">YOUR CREATIVE WORKSPACE</p>
      <h1 id="welcome-title">Good work starts with a clear view.</h1>
      <p className="welcome-copy">
        UIUX Toolbox brings the small, useful tools of design and development together.
      </p>
      <div className="welcome-note">
        <span className="status-dot" aria-hidden="true" />
        <span>Your toolbox is ready for what’s next.</span>
      </div>
      <button className="primary-button welcome-action" onClick={onOpenDevToolbox}>Open Dev Toolbox <span aria-hidden="true">→</span></button>
    </section>
  )
}
