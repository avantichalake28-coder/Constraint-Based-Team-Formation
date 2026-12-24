import type { InputHTMLAttributes } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

interface EmailFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  label: string;
  name: string;
  registration: UseFormRegisterReturn;
}

export function EmailField({
  error,
  label,
  name,
  registration,
  ...inputProps
}: EmailFieldProps) {
  const errorId = `${name}-error`;

  return (
    <div className="form-field">
      <label className="sr-only" htmlFor={name}>
        {label}
      </label>
      <div className={`input-shell${error ? " input-shell--error" : ""}`}>
        <input
          {...registration}
          {...inputProps}
          aria-describedby={error ? errorId : undefined}
          aria-invalid={Boolean(error)}
          autoComplete="email"
          className="input-shell__input"
          id={name}
          placeholder={label}
          type="email"
        />
      </div>
      {error && (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}
