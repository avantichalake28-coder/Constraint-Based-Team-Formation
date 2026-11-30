import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { exchangeSocial, finishSocial, type SocialResult } from "../../../services/auth/socialAuth";
import { setAccessToken, clearAccessToken } from "../../../services/auth/accessToken";
import { authService } from "../../../services/auth/authService";
import { useAuthStore } from "../../../stores/authStore";
import { getApiErrorMessage } from "../../../utils/apiError";

export function SocialCallbackPage() {
  const { provider = "" } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const signIn = useAuthStore(s => s.signIn);
  const [result, setResult] = useState<SocialResult>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(false);
  const [resent, setResent] = useState(false);
  const request = useRef<ReturnType<typeof exchangeSocial> | null>(null);
  useEffect(() => {
    let active = true;
    request.current ??= exchangeSocial(provider, search);
    window.history.replaceState(window.history.state, "", window.location.pathname);
    request.current.then(({ result, remember }) => {
      if (active) { setResult(result); setRemember(remember); }
    }).catch(reason => { if (active) setError(getApiErrorMessage(reason)); });
    return () => { active = false; };
  }, [provider, search]);

  useEffect(() => {
    const login = result?.login;
    if (!login) return;
    let active = true;
    setAccessToken(login.accessToken, login.expiresInSeconds, remember);
    authService.me().then(user => {
      if (active) {
        signIn(user);
        void navigate(user.role === "ADMIN" ? "/admin" : user.role === "MENTOR" ? "/mentor" : "/app", { replace: true });
      }
    }).catch(reason => { if (active) { clearAccessToken(); setError(getApiErrorMessage(reason)); } });
    return () => { active = false; };
  }, [result, remember, navigate, signIn]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!result?.ticket || busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      setResult(await finishSocial(result.ticket, {
        name: String(fields.get("name") || ""), srn: String(fields.get("srn") || ""),
        password: String(fields.get("password") || ""), terms: fields.has("terms"),
      }));
    } catch (reason) { setError(getApiErrorMessage(reason)); }
    finally { setBusy(false); }
  }
  const joining = result?.action === "register";
  const linking = result?.action === "link";
  return <div className="auth-form">
    <header className="auth-form__header"><h1>{joining ? "Complete registration" : linking ? "Connect your account" : result?.action === "verify" ? "Check your college email" : "Provider sign-in"}</h1></header>
    {error && <p role="alert" className="field-error">{error}</p>}
    {!error && (!result || result.action === "login") && <p role="status">Finishing sign-in…</p>}
    {result?.action === "verify" && <>
      <p>Open the verification email for {result.email}, then sign in with your provider.</p>
      {resent ? <p role="status">Verification email requested. Check your inbox and spam folder.</p> :
        <button className="text-action" type="button" disabled={busy} onClick={async () => {
          setError(""); setBusy(true);
          try { await authService.resendVerification(result.email!); setResent(true); }
          catch (reason) { setError(getApiErrorMessage(reason)); }
          finally { setBusy(false); }
        }}>Resend verification email</button>}
    </>}
    {(joining || linking) && <form className="register-form" onSubmit={submit}>
      <p>{linking ? "Enter your SkillMatch password once to connect this provider to " : "Register with "}{result?.email}.</p>
      {joining ? <>
        <label className="student-field">Full name<input required maxLength={150} name="name" autoComplete="name" /></label>
        <label className="student-field">Student registration number<input required name="srn" placeholder="02FE24BCS141" maxLength={50} /></label>
        <label className="student-field">Backup SkillMatch password<input required name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} /></label>
        <label className="terms-option"><input required type="checkbox" name="terms" /> I agree to the Terms &amp; Conditions</label>
      </> : <label className="student-field">SkillMatch password<input required name="password" type="password" autoComplete="current-password" /></label>}
      <button type="submit" className="primary-button" disabled={busy}>{busy ? "Please wait…" : joining ? "Create account" : "Connect and sign in"}</button>
    </form>}
    <p className="auth-switch"><Link to="/login">Back to sign in</Link> · <Link to="/register">Register</Link></p>
  </div>;
}
