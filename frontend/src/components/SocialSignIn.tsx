import { Github } from "lucide-react";
import { useState } from "react";
import { startSocial, type Provider } from "../services/auth/socialAuth";
import { getApiErrorMessage } from "../utils/apiError";

export function SocialSignIn({ register = false, remember }: { register?: boolean; remember?: () => boolean }) {
  const [pending, setPending] = useState<Provider | null>(null);
  const [error, setError] = useState("");

  async function start(provider: Provider) {
    setPending(provider);
    setError("");
    try {
      await startSocial(provider, register, remember?.() ?? false);
    } catch (reason) {
      setError(getApiErrorMessage(reason));
      setPending(null);
    }
  }

  return <>
    <div aria-hidden="true" className="auth-divider"><span /><span>or</span><span /></div>
    <div className="social-options">
      {(["google", "github"] as const).map(provider => (
        <button type="button" className="social-button" key={provider} disabled={pending !== null} onClick={() => void start(provider)}>
          {provider === "google" ? <span aria-hidden="true" className="google-mark">G</span> : <Github aria-hidden="true" size={18} />}
          <span>{pending === provider ? "Opening" : register ? "Sign up with" : "Continue with"} {provider === "google" ? "Google" : "GitHub"}</span>
        </button>
      ))}
    </div>
    {error && <p role="alert" className="field-error">{error}</p>}
  </>;
}
