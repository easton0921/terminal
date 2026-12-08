import { useState } from "react"
import PasswordField from "./PasswordField"

function PasswordRecovery({ email: initialEmail = "", pending, onBack, onSendOtp, onVerifyOtp, onResetPassword }) {
  const [step, setStep] = useState("email")
  const [email, setEmail] = useState(initialEmail)
  const [otp, setOtp] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  async function handleSendOtp(event) {
    event.preventDefault()
    setError("")

    try {
      await onSendOtp(email)
      setStep("otp")
      setNotice("If the account exists, a verification code has been sent to your email.")
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault()
    setError("")

    try {
      await onVerifyOtp({ email, otp })
      setStep("reset")
      setNotice("Code verified. Choose a new password.")
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault()
    setError("")
    const form = new FormData(event.currentTarget)

    try {
      await onResetPassword({ email, otp, newPassword: form.get("newPassword") })
      onBack("Your password has been reset. You can now sign in.")
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <>
      <h1 className="form-title" id="form-title">Reset password</h1>
      {notice && <p className="recovery-notice" role="status">{notice}</p>}
      {error && <p className="recovery-error" role="alert">{error}</p>}

      {step === "email" && (
        <form className="auth-form recovery-form" onSubmit={handleSendOtp}>
          <div className="field">
            <label htmlFor="recovery-email">Email address</label>
            <input
              autoComplete="email"
              id="recovery-email"
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </div>
          <button className="button button-primary" disabled={pending} type="submit">
            {pending ? "Please wait…" : "Send verification code"}
          </button>
        </form>
      )}

      {step === "otp" && (
        <form className="auth-form recovery-form" onSubmit={handleVerifyOtp}>
          <div className="field">
            <label htmlFor="recovery-otp">6-digit verification code</label>
            <input
              autoComplete="one-time-code"
              id="recovery-otp"
              inputMode="numeric"
              maxLength={6}
              minLength={6}
              onChange={(event) => setOtp(event.target.value)}
              pattern="[0-9]{6}"
              required
              value={otp}
            />
          </div>
          <button className="button button-primary" disabled={pending} type="submit">
            {pending ? "Please wait…" : "Verify code"}
          </button>
          <button className="inline-link recovery-back" type="button" onClick={() => setStep("email")}>
            Use a different email
          </button>
        </form>
      )}

      {step === "reset" && (
        <form className="auth-form recovery-form" onSubmit={handleResetPassword}>
          <PasswordField
            autoComplete="new-password"
            hint="At least 8 characters"
            id="recovery-new-password"
            label="New password"
            maxLength={72}
            minLength={8}
            name="newPassword"
            placeholder="Create a new password"
          />
          <button className="button button-primary" disabled={pending} type="submit">
            {pending ? "Please wait…" : "Reset password"}
          </button>
        </form>
      )}

      <p className="form-footnote">
        <button className="inline-link" type="button" onClick={() => onBack()}>
          Back to sign in
        </button>
      </p>
    </>
  )
}

export default PasswordRecovery
