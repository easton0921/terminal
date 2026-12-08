import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  loginUser,
  registerUser,
  resetPassword,
  sendPasswordResetOtp,
  verifyPasswordResetOtp,
} from "../api/authApi"
import { setAccessToken } from "../../../api/httpClient"
import EmailVerificationDialog from "../components/EmailVerificationDialog"
import LoginForm from "../components/LoginForm"
import PasswordRecovery from "../components/PasswordRecovery"
import RegisterForm from "../components/RegisterForm"
import "../auth.css"

function getErrorMessage(error) {
  if (error instanceof TypeError) {
    return "Could not reach the API. Make sure both the frontend and backend are running."
  }

  return error.message
}

function AuthPage({ mode, onLogin }) {
  const location = useLocation()
  const navigate = useNavigate()
  const isRegistering = mode === "register"
  const isRecoveringPassword = mode === "recovery"
  const verificationRedirect = new URLSearchParams(location.search).get("verified") === "1"
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState(() => {
    if (verificationRedirect) {
      return {
        type: "success",
        title: "Email verified",
        message: "Your email is verified. You can now sign in.",
      }
    }

    return location.state?.notice
      ? {
          type: "success",
          title: location.state.noticeTitle || "Success",
          message: location.state.notice,
        }
      : null
  })
  const [verificationEmail, setVerificationEmail] = useState(
    location.state?.verificationEmail || null,
  )

  useEffect(() => {
    if (verificationRedirect) {
      navigate("/login", { replace: true, state: location.state })
    }
  }, [location.state, navigate, verificationRedirect])

  async function handleLogin(credentials) {
    setFeedback(null)
    setPending(true)

    try {
      const result = await loginUser(credentials)
      setAccessToken(result.accessToken)
      onLogin({ user: result.data, accessToken: result.accessToken })
      navigate("/dashboard", { replace: true })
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
      const result = await registerUser(details)
      setVerificationEmail(details.email)
      navigate("/login", {
        replace: true,
        state: {
          verificationEmail: details.email,
          notice: result.message,
          noticeTitle: "Registration complete",
        },
      })
    } catch (error) {
      setFeedback({ type: "error", message: getErrorMessage(error) })
    } finally {
      setPending(false)
    }
  }

  function runRecoveryRequest(request) {
    return async (payload) => {
      setPending(true)
      try {
        return await request(payload)
      } finally {
        setPending(false)
      }
    }
  }

  function finishPasswordRecovery(message) {
    navigate("/login", {
      replace: true,
      state: message ? { notice: message, noticeTitle: "Password reset" } : null,
    })
  }

  function closeVerificationDialog() {
    setVerificationEmail(null)
    navigate(location.pathname, { replace: true, state: null })
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="Terminal home">
          <span className="brand-mark">T</span>
          <span>terminal<span className="brand-period">.</span></span>
        </Link>
      </header>

      <div className="auth-layout">
        <section className="form-panel" aria-labelledby="form-title">
          {!isRecoveringPassword && (
            <h1 className="form-title" id="form-title">
              {isRegistering ? "Create account" : "Sign in"}
            </h1>
          )}

          {!isRecoveringPassword && feedback && (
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

          {isRecoveringPassword ? (
            <PasswordRecovery
              email={location.state?.email || ""}
              onBack={finishPasswordRecovery}
              onResetPassword={runRecoveryRequest(resetPassword)}
              onSendOtp={runRecoveryRequest(sendPasswordResetOtp)}
              onVerifyOtp={runRecoveryRequest(verifyPasswordResetOtp)}
              pending={pending}
            />
          ) : isRegistering ? (
            <RegisterForm
              pending={pending}
              onLoginClick={() => navigate("/login")}
              onSubmit={handleRegister}
            />
          ) : (
            <LoginForm
              pending={pending}
              onForgotPassword={() => navigate("/forgot-password")}
              onRegisterClick={() => navigate("/register")}
              onSubmit={handleLogin}
            />
          )}
        </section>
      </div>

      {verificationEmail && (
        <EmailVerificationDialog
          email={verificationEmail}
          onClose={closeVerificationDialog}
        />
      )}
    </main>
  )
}

export default AuthPage
