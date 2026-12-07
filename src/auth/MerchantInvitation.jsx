import { useState } from "react";

export default function MerchantInvitation({ token, onAccepted }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function accept(event) {
    event.preventDefault();
    if (password.length < 12) { setMessage("Use at least 12 characters for your password."); return; }
    if (password !== confirmation) { setMessage("The passwords do not match."); return; }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/merchant-invitations/accept", {
        method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Invitation could not be accepted.");
      onAccepted({ ...payload.user, accessToken: payload.accessToken });
    } catch (error) {
      setMessage(error.message || "Invitation could not be accepted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="rider-invitation-page">
      <form onSubmit={accept} className="rider-invitation-card">
        <h1>Set up your merchant account</h1>
        <p>Choose a password to accept the FoodHub restaurant owner invitation. This link can only be used once.</p>
        <label>Password<input type="password" autoComplete="new-password" minLength={12} maxLength={1024} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        <label>Confirm password<input type="password" autoComplete="new-password" minLength={12} maxLength={1024} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></label>
        {message && <p className="rider-invitation-message" role="alert">{message}</p>}
        <button disabled={busy} type="submit">{busy ? "Activating…" : "Activate account"}</button>
      </form>
    </main>
  );
}
