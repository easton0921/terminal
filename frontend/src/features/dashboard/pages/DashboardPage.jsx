import { useState } from "react"
import { Link } from "react-router-dom"
import { changePassword } from "../../auth/api/authApi"
import PasswordField from "../../auth/components/PasswordField"

function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
}

function getMemberDate(value) {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return "—"

  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(date)
}

function DashboardPage({ user, onSignOut }) {
  const [passwordFeedback, setPasswordFeedback] = useState(null)
  const [passwordPending, setPasswordPending] = useState(false)

  async function handleChangePassword(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setPasswordFeedback(null)
    setPasswordPending(true)

    try {
      const currentPassword = form.get("currentPassword")
      const newPassword = form.get("newPassword")
      await changePassword({ currentPassword, newPassword })
      formElement.reset()
      setPasswordFeedback({ type: "success", message: "Your password was updated." })
    } catch (error) {
      setPasswordFeedback({ type: "error", message: error.message })
    } finally {
      setPasswordPending(false)
    }
  }

  const firstName = user.name.trim().split(/\s+/)[0]

  return (
    <main className="session-page dashboard-page">
      <header className="topbar">
        <Link className="brand" to="/dashboard" aria-label="Dashboard home">
          <span className="brand-mark">T</span>
          <span>terminal<span className="brand-period">.</span></span>
        </Link>
        <div className="dashboard-header-actions">
          <span className="dashboard-header-label">YOUR WORKSPACE</span>
          <Link className="dashboard-profile-nav" to="/profile">Profile</Link>
          <button className="dashboard-signout" onClick={onSignOut} type="button">
            Sign out <span aria-hidden="true">↗</span>
          </button>
        </div>
      </header>

      <div className="dashboard-content">
        <section className="dashboard-hero" aria-labelledby="dashboard-title">
          <div className="dashboard-hero-copy">
            <p className="dashboard-kicker"><span /> ACCOUNT OVERVIEW</p>
            <h1 id="dashboard-title">Welcome back, {firstName}.</h1>
            <p>Your Terminal space is ready. Here’s your account at a glance.</p>
          </div>
          <div className="dashboard-hero-account">
            <div className="dashboard-avatar" aria-hidden="true">{getInitials(user.name)}</div>
            <div className="dashboard-hero-user">
              <span className="dashboard-active">
                <span /> {user.email_verified === false ? "VERIFY YOUR EMAIL" : "ACTIVE ACCOUNT"}
              </span>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
            <span className="dashboard-orbit dashboard-orbit-one" aria-hidden="true" />
            <span className="dashboard-orbit dashboard-orbit-two" aria-hidden="true" />
          </div>
          <span className="dashboard-hero-mark" aria-hidden="true">T.</span>
        </section>

        {user.email_verified === false && (
          <p className="email-verification-notice" role="status">
            Your new email address needs verification. Check your inbox for the confirmation link.
          </p>
        )}

        <div className="dashboard-grid">
          <section className="dashboard-card account-card" aria-labelledby="account-title">
            <div className="dashboard-card-heading">
              <div className="dashboard-card-icon" aria-hidden="true">◎</div>
              <div>
                <h2 id="account-title">Account details</h2>
                <p>Your profile information</p>
              </div>
              <Link className="dashboard-profile-link" to="/profile">Manage</Link>
            </div>
            <dl className="dashboard-details">
              <div>
                <dt>Full name</dt>
                <dd>{user.name}</dd>
              </div>
              <div>
                <dt>Email address</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>Account type</dt>
                <dd><span className="dashboard-role">{user.role}</span></dd>
              </div>
              <div>
                <dt>Member since</dt>
                <dd>{getMemberDate(user.created_at)}</dd>
              </div>
            </dl>
          </section>

          <section className="dashboard-card security-card" aria-labelledby="security-title">
            <div className="dashboard-card-heading">
              <div className="dashboard-card-icon security-icon" aria-hidden="true">⌑</div>
              <div>
                <h2 id="security-title">Security</h2>
                <p>Keep your account protected</p>
              </div>
              <span className="security-badge">PRIVATE</span>
            </div>
            <form className="auth-form dashboard-password-form" onSubmit={handleChangePassword}>
              <h3>Change password</h3>
              <p className="security-description">Choose a strong password you don’t use elsewhere.</p>
              {passwordFeedback && (
                <p
                  className={`recovery-${passwordFeedback.type}`}
                  role={passwordFeedback.type === "error" ? "alert" : "status"}
                >
                  {passwordFeedback.message}
                </p>
              )}
              <PasswordField
                autoComplete="current-password"
                id="current-password"
                label="Current password"
                maxLength={72}
                name="currentPassword"
                placeholder="Enter current password"
              />
              <PasswordField
                autoComplete="new-password"
                hint="8+ characters"
                id="new-password"
                label="New password"
                maxLength={72}
                minLength={8}
                name="newPassword"
                placeholder="Create a new password"
              />
              <button className="button button-primary" disabled={passwordPending} type="submit">
                {passwordPending ? "Updating…" : "Update password"}
                {!passwordPending && <span aria-hidden="true">↗</span>}
              </button>
            </form>
          </section>
        </div>

        <footer className="dashboard-footer">
          <span>TERMINAL <span aria-hidden="true">·</span> YOUR ACCOUNT, YOUR SPACE</span>
          <span>Signed in as {user.email}</span>
        </footer>
      </div>
    </main>
  )
}

export default DashboardPage
