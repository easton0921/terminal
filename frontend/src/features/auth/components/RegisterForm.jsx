import PasswordField from "./PasswordField"

function RegisterForm({ pending, onLoginClick, onSubmit }) {
  function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    onSubmit({
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
    })
  }

  return (
    <>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="register-name">Full name</label>
          <input
            autoComplete="name"
            id="register-name"
            maxLength={100}
            minLength={2}
            name="name"
            placeholder="e.g. Alex Morgan"
            required
          />
        </div>

        <div className="field">
          <label htmlFor="register-email">Email address</label>
          <input
            autoComplete="email"
            id="register-email"
            maxLength={254}
            name="email"
            placeholder="you@example.com"
            required
            type="email"
          />
        </div>

        <PasswordField
          autoComplete="new-password"
          hint="At least 8 characters"
          id="register-password"
          label="Password"
          maxLength={72}
          minLength={8}
          name="password"
          placeholder="Create a password"
        />

        <button className="button button-primary" disabled={pending} type="submit">
          {pending ? "Please wait…" : "Create account"}
          {!pending && <span aria-hidden="true">↗</span>}
        </button>
      </form>

      <p className="form-footnote">
        After registering, check your inbox to verify your email before signing in.
        {" "}
        <button type="button" className="inline-link" onClick={onLoginClick}>
          Sign in
        </button>
      </p>
    </>
  )
}

export default RegisterForm
