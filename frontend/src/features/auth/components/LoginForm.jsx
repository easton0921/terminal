import PasswordField from "./PasswordField"

function LoginForm({ pending, onForgotPassword, onRegisterClick, onSubmit }) {
  function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    onSubmit({
      email: form.get("email"),
      password: form.get("password"),
    })
  }

  return (
    <>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="login-email">Email address</label>
          <input
            autoComplete="email"
            id="login-email"
            maxLength={254}
            name="email"
            placeholder="you@example.com"
            required
            type="email"
          />
        </div>

        <PasswordField
          autoComplete="current-password"
          id="login-password"
          label="Password"
          labelAction={
            <button type="button" className="inline-link" onClick={onForgotPassword}>
              Forgot password?
            </button>
          }
          maxLength={72}
          name="password"
          placeholder="Enter your password"
        />

        <button className="button button-primary" disabled={pending} type="submit">
          {pending ? "Please wait…" : "Sign in"}
          {!pending && <span aria-hidden="true">↗</span>}
        </button>
      </form>

      <p className="form-footnote">
        New to Terminal?{" "}
        <button type="button" className="inline-link" onClick={onRegisterClick}>
          Create an account
        </button>
      </p>
    </>
  )
}

export default LoginForm
