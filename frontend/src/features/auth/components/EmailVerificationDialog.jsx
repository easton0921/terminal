import { useEffect, useRef } from "react"

function EmailVerificationDialog({ email, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined

    if (!dialog.open) dialog.showModal()

    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  function handleCancel(event) {
    event.preventDefault()
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="verification-dialog"
      aria-labelledby="verification-title"
      aria-describedby="verification-description"
      onCancel={handleCancel}
    >
      <section className="verification-card">
        <button
          type="button"
          className="verification-close"
          aria-label="Close email verification message"
          onClick={onClose}
        >
          ×
        </button>

        <div className="verification-art" aria-hidden="true">
          <div className="verification-envelope">
            <svg viewBox="0 0 48 48" fill="none">
              <rect x="7" y="12" width="34" height="25" rx="5" />
              <path d="m9 16 15 11 15-11" />
            </svg>
          </div>
          <span className="verification-check">✓</span>
          <span className="verification-spark verification-spark-one">✳</span>
          <span className="verification-spark verification-spark-two">✦</span>
        </div>

        <p className="eyebrow">ONE LAST STEP</p>
        <h2 id="verification-title">Verify your email</h2>
        <p id="verification-description" className="verification-copy">
          We’ve sent a verification link to
        </p>
        <p className="verification-address">{email}</p>
        <p className="verification-note">
          Open the link in your inbox to activate your account. Once verified, come back here to sign in.
        </p>
        <button type="button" className="button button-primary verification-continue" autoFocus onClick={onClose}>
          Continue to sign in
          <span aria-hidden="true">↗</span>
        </button>
        <p className="verification-spam-note">Can’t find the email? Check your spam or promotions folder.</p>
      </section>
    </dialog>
  )
}

export default EmailVerificationDialog
