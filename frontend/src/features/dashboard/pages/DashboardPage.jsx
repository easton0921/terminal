import { Link } from "react-router-dom"

function DashboardPage({ onSignOut, unreadCount, userName }) {
  return (
    <main className="session-page dashboard-page">
      <header className="topbar">
        <Link className="brand" to="/dashboard" aria-label="Dashboard home">
          <span className="brand-mark">T</span>
          <span>terminal<span className="brand-period">.</span></span>
        </Link>
        <div className="dashboard-header-actions">
          <span className="dashboard-header-label">YOUR WORKSPACE</span>
          <Link className="dashboard-profile-nav" to="/chat">
            Chat
            {unreadCount > 0 && <span className="chat-nav-badge">{unreadCount}</span>}
          </Link>
          <Link className="dashboard-profile-nav" to="/profile">Profile</Link>
          <button className="dashboard-signout" onClick={onSignOut} type="button">
            Sign out <span aria-hidden="true">↗</span>
          </button>
        </div>
      </header>

      <div className="dashboard-content">
        <section className="dashboard-hero" aria-labelledby="dashboard-title">
          <div className="dashboard-hero-copy">
            <p className="dashboard-kicker"><span /> OVERVIEW</p>
            <h1 id="dashboard-title">
              {userName ? `Welcome, ${userName}.` : "Welcome to Terminal."}
            </h1>
            <p>Your workspace is ready. Visit your profile to manage your details and security.</p>
            <Link className="dashboard-profile-nav dashboard-profile-cta" to="/profile">
              Go to profile <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <span className="dashboard-hero-mark" aria-hidden="true">T.</span>
        </section>

        <footer className="dashboard-footer">
          <span>TERMINAL <span aria-hidden="true">·</span> YOUR WORKSPACE</span>
        </footer>
      </div>
    </main>
  )
}

export default DashboardPage
