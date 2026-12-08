import { useState } from "react"
import { Link } from "react-router-dom"
import { updateCurrentProfile } from "../api/userApi"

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

function ProfilePage({ user, onSignOut, onUserUpdate }) {
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setFeedback(null)
    setPending(true)

    try {
      const result = await updateCurrentProfile({
        name: form.get("name"),
        email: form.get("email"),
      })
      const emailChanged = result.data.email.toLowerCase() !== user.email.toLowerCase()
      onUserUpdate(result.data)
      setFeedback({
        type: "success",
        message: emailChanged
          ? "Profile saved. Check your new email inbox and verify the address before signing in again."
          : "Your profile details have been saved.",
      })
    } catch (error) {
      setFeedback({ type: "error", message: error.message })
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="session-page profile-page">
      <header className="topbar">
        <Link className="brand" to="/dashboard" aria-label="Dashboard home">
          <span className="brand-mark">T</span>
          <span>terminal<span className="brand-period">.</span></span>
        </Link>
        <nav className="profile-navigation" aria-label="Account navigation">
          <Link className="profile-nav-link" to="/dashboard">Overview</Link>
          <span className="profile-nav-current" aria-current="page">Profile</span>
          <button className="dashboard-signout" onClick={onSignOut} type="button">
            Sign out <span aria-hidden="true">↗</span>
          </button>
        </nav>
      </header>

      <div className="profile-content">
        <div className="profile-page-heading">
          <p className="dashboard-kicker"><span /> ACCOUNT SETTINGS</p>
          <h1>Your profile</h1>
          <p>Manage your personal information and how your account appears.</p>
        </div>

        {user.email_verified === false && (
          <p className="profile-email-warning" role="status">
            Your email address needs verification. Check your inbox for the confirmation link.
          </p>
        )}

        <div className="profile-layout">
          <aside className="profile-summary-card" aria-label="Profile summary">
            <div className="profile-summary-orb" aria-hidden="true" />
            <div className="profile-avatar" aria-hidden="true">{getInitials(user.name)}</div>
            <p className="profile-summary-label">SIGNED IN AS</p>
            <h2>{user.name}</h2>
            <p className="profile-summary-email">{user.email}</p>
            <div className="profile-summary-divider" />
            <div className="profile-summary-row">
              <span>Account type</span>
              <strong>{user.role}</strong>
            </div>
            <div className="profile-summary-row">
              <span>Member since</span>
              <strong>{getMemberDate(user.created_at)}</strong>
            </div>
            <div className="profile-status">
              <span />
              {user.email_verified === false ? "Email verification pending" : "Account active"}
            </div>
          </aside>

          <section className="profile-edit-panel" aria-labelledby="profile-form-title">
            <div className="profile-panel-heading">
              <div>
                <p className="profile-panel-kicker">PERSONAL DETAILS</p>
                <h2 id="profile-form-title">Personal information</h2>
                <p>Update your name or the email address linked to your account.</p>
              </div>
              <span className="profile-panel-icon" aria-hidden="true">✳</span>
            </div>

            {feedback && (
              <p
                className={`profile-feedback profile-feedback-${feedback.type}`}
                role={feedback.type === "error" ? "alert" : "status"}
              >
                {feedback.message}
              </p>
            )}

            <form className="profile-edit-form" onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="profile-name">Full name</label>
                <input
                  autoComplete="name"
                  defaultValue={user.name}
                  id="profile-name"
                  maxLength={100}
                  minLength={2}
                  name="name"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="profile-email">Email address</label>
                <input
                  autoComplete="email"
                  defaultValue={user.email}
                  id="profile-email"
                  maxLength={254}
                  name="email"
                  required
                  type="email"
                />
                <span className="profile-field-hint">
                  Changing your email requires verifying the new address.
                </span>
              </div>
              <button className="button button-primary profile-save-button" disabled={pending} type="submit">
                {pending ? "Saving profile…" : "Save changes"}
                {!pending && <span aria-hidden="true">↗</span>}
              </button>
            </form>

            <div className="profile-panel-footer">
              <span className="profile-panel-lock" aria-hidden="true">⌑</span>
              Your personal information is only visible to you.
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

export default ProfilePage
