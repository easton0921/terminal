function DashboardPage({ user, onSignOut }) {
  return (
    <main className="session-page">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Terminal home">
          <span className="brand-mark">T</span>
          <span>terminal<span className="brand-period">.</span></span>
        </a>
        <span className="topbar-label">DASHBOARD</span>
      </header>

      <section className="welcome-card" aria-labelledby="dashboard-title">
        <div className="welcome-icon" aria-hidden="true">✓</div>
        <p className="eyebrow">ACCOUNT</p>
        <h1 id="dashboard-title">Welcome, {user.name}.</h1>
        <p className="welcome-copy">
          Signed in as <strong>{user.email}</strong>.
        </p>
        <div className="account-detail">
          <span>Account role</span>
          <strong>{user.role}</strong>
        </div>
        <button className="button button-secondary signout-button" onClick={onSignOut}>
          Sign out
        </button>
      </section>
    </main>
  )
}

export default DashboardPage
