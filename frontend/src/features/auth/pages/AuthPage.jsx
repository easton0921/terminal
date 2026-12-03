import { useEffect, useState } from "react"
import { loginUser, registerUser } from "../api/authApi"
import EmailVerificationDialog from "../components/EmailVerificationDialog"
import LoginForm from "../components/LoginForm"
import RegisterForm from "../components/RegisterForm"
import DashboardPage from "../../dashboard/pages/DashboardPage"
import "../auth.css"

function getErrorMessage(error) {
  if (error instanceof TypeError) {
    return "Could not reach the API. Make sure both the frontend and backend are running."
  }

  return error.message
}

function AuthPage() {
  const [verificationRedirect] = useState(
    () => new URLSearchParams(window.location.search).get("verified") === "1",
  )
  const [mode, setMode] = useState(verificationRedirect ? "login" : "register")
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(
    verificationRedirect
      ? {
          type: "success",
          title: "Email verified",
          message: "Your email is verified. You can now sign in.",
        }
      : null,
  )
  const [session, setSession] = useState(null)
  const [verificationEmail, setVerificationEmail] = useState(null)
  const isRegistering = mode === "register"

  useEffect(() => {
    if (!verificationRedirect) return

    const url = new URL(window.location.href)
    url.searchParams.delete("verified")
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`)
  }, [verificationRedirect])

  function changeMode(nextMode) {
    setMode(nextMode)
    setFeedback(null)
  }

  async function handleLogin(credentials) {
    setFeedback(null)
    setPending(true)

    try {
      const result = await loginUser(credentials)
      setSession({ user: result.data, accessToken: result.accessToken })
    } catch (error) {
      setFeedback({ type: "error", message: getErrorMessage(error) })
    } finally {
      setPending(false)
    }
  }

  async function handleRegister(details) {
    setFeedback(null)
    setPending(true)

    try {
      await registerUser(details)
      setVerificationEmail(details.email)
      setMode("login")
    } catch (error) {
      setFeedback({ type: "error", message: getErrorMessage(error) })
    } finally {
      setPending(false)
    }
  }

  if (session) {
    return <DashboardPage user={session.user} onSignOut={() => setSession(null)} />
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Terminal home">
          <span className="brand-mark">T</span>
          <span>terminal<span className="brand-period">.</span></span>
        </a>
      </header>

      <div className="auth-layout">
        <section className="form-panel" aria-labelledby="form-title">
          <h1 className="form-title" id="form-title">
            {isRegistering ? "Create account" : "Sign in"}
          </h1>

          <div className="mode-switch" role="group" aria-label="Choose sign-in or registration">
            <button
              type="button"
              className={mode === "login" ? "mode-button active" : "mode-button"}
              aria-pressed={mode === "login"}
              disabled={pending}
              onClick={() => changeMode("login")}
            >
              Sign in
            </button>
            <button
              type="button"
              className={mode === "register" ? "mode-button active" : "mode-button"}
              aria-pressed={mode === "register"}
              disabled={pending}
              onClick={() => changeMode("register")}
            >
              Create account
            </button>
          </div>

          {feedback && (
            <div
              className={`feedback-toast feedback-toast-${feedback.type}`}
              role={feedback.type === "error" ? "alert" : "status"}
            >
              <span className="feedback-toast-icon" aria-hidden="true">
                {feedback.type === "error" ? "!" : "✓"}
              </span>
              <div className="feedback-toast-content">
                <strong>
                  {feedback.title || (isRegistering ? "Registration failed" : "Sign-in failed")}
                </strong>
                <p>{feedback.message}</p>
              </div>
              <button
                type="button"
                className="feedback-toast-dismiss"
                aria-label="Dismiss alert"
                onClick={() => setFeedback(null)}
              >
                ×
              </button>
            </div>
          )}

          {isRegistering ? (
            <RegisterForm pending={pending} onSubmit={handleRegister} />
          ) : (
            <LoginForm
              pending={pending}
              onRegisterClick={() => changeMode("register")}
              onSubmit={handleLogin}
            />
          )}
        </section>
      </div>

      {verificationEmail && (
        <EmailVerificationDialog
          email={verificationEmail}
          onClose={() => setVerificationEmail(null)}
        />
      )}
    </main>
  )
}

export default AuthPage
