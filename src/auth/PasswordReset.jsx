import { useState } from "react";

export default function PasswordReset({ token, onComplete }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(false);

  async function reset(event) {
    event.preventDefault();
    if (password.length < 12) { setMessage("Use at least 12 characters for your password."); return; }
    if (password !== confirmation) { setMessage("The passwords do not match."); return; }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/password-reset/accept", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Password could not be reset.");
      setCompleted(true);
    } catch (error) {
      setMessage(error.message || "Password could not be reset.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="rider-invitation-page">
      {completed ? (
        <section className="rider-invitation-card">
          <h1>Password updated</h1>
          <p>Your password has been changed and other sessions have been signed out. Sign in with your new password.</p>
          <button type="button" onClick={onComplete}>Continue to sign in</button>
        </section>
      ) : (
        <form onSubmit={reset} className="rider-invitation-card">
          <h1>Reset your merchant password</h1>
          <p>This one-time reset link expires after 7 days. Choose a new password to continue.</p>
          <label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={1024} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          <label>Confirm new password<input type="password" autoComplete="new-password" minLength={12} maxLength={1024} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></label>
          {message && <p className="rider-invitation-message" role="alert">{message}</p>}
          <button disabled={busy} type="submit">{busy ? "Updating…" : "Set new password"}</button>
        </form>
      )}
    </main>
  );
}
