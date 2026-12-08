import { useState } from "react"

function PasswordField({
  autoComplete,
  hint,
  id,
  label,
  labelAction,
  maxLength,
  minLength,
  name,
  placeholder,
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="field">
      <div className="field-label-row">
        <label htmlFor={id}>{label}</label>
        {labelAction || (hint && <span className="field-hint">{hint}</span>)}
      </div>
      <div className="password-input-wrap">
        <input
          autoComplete={autoComplete}
          id={id}
          maxLength={maxLength}
          minLength={minLength}
          name={name}
          placeholder={placeholder}
          required
          type={visible ? "text" : "password"}
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((current) => !current)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5-9.5-6.5-9.5-6.5Z" />
            <circle cx="12" cy="12" r="2.7" />
            {visible && <path d="m4 4 16 16" />}
          </svg>
        </button>
      </div>
    </div>
  )
}

export default PasswordField
