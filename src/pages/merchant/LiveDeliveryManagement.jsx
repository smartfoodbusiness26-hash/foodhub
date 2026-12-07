import { useCallback, useEffect, useState } from "react";
import { Bike, MapPin, Phone, RefreshCw, Truck } from "lucide-react";
import "./LiveDeliveryManagement.css";

export default function LiveDeliveryManagement() {
  const [riders, setRiders] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [selectedRiders, setSelectedRiders] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ fullName: "", email: "", phone: "", vehicleType: "" });
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviting, setInviting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [riderResponse, deliveryResponse] = await Promise.all([
        fetch("/api/merchant/riders", { credentials: "same-origin" }),
        fetch("/api/merchant/deliveries", { credentials: "same-origin" }),
      ]);
      const [riderResult, deliveryResult] = await Promise.all([riderResponse.json(), deliveryResponse.json()]);
      if (!riderResponse.ok) throw new Error(riderResult.error || "Riders could not be loaded.");
      if (!deliveryResponse.ok) throw new Error(deliveryResult.error || "Deliveries could not be loaded.");
      setRiders(riderResult.riders);
      setDeliveries(deliveryResult.deliveries);
      setError("");
    } catch (cause) {
      setError(cause.message || "Delivery data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 20000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [refresh]);

  async function assign(orderId) {
    const riderProfileId = selectedRiders[orderId];
    if (!riderProfileId) return;
    try {
      const response = await fetch(`/api/merchant/orders/${encodeURIComponent(orderId)}/assignments`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ riderProfileId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Rider assignment failed.");
      setSelectedRiders((current) => ({ ...current, [orderId]: "" }));
      await refresh();
    } catch (cause) {
      setError(cause.message || "Rider assignment failed.");
    }
  }

  async function inviteRider(event) {
    event.preventDefault();
    setInviting(true);
    setError("");
    try {
      const response = await fetch("/api/merchant/riders/invitations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(inviteForm),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Rider invitation could not be created.");
      setInviteUrl(result.invitation.inviteUrl);
      setInviteForm({ fullName: "", email: "", phone: "", vehicleType: "" });
      await refresh();
    } catch (cause) {
      setError(cause.message || "Rider invitation could not be created.");
    } finally {
      setInviting(false);
    }
  }

  const activeRiders = riders.filter((rider) => rider.status === "Active");

  return (
    <section className="live-delivery-page">
      <header className="live-delivery-header">
        <div><h1>Delivery & Riders</h1><p>Assign ready orders to active rider accounts and follow delivery progress.</p></div>
        <button type="button" onClick={refresh} aria-label="Refresh delivery data"><RefreshCw size={18} /> Refresh</button>
      </header>
      {error && <p className="live-delivery-error" role="alert">{error}</p>}
      {loading ? <p className="live-delivery-empty">Loading delivery data…</p> : (
        <>
          <section className="live-delivery-panel">
            <div className="live-rider-heading"><h2><Bike size={20} /> Rider accounts</h2><button type="button" onClick={() => { setInviteOpen((open) => !open); setInviteUrl(""); }}>Invite rider</button></div>
            {inviteOpen && <form className="live-rider-invite" onSubmit={inviteRider}>
              <label>Full name<input required maxLength={120} value={inviteForm.fullName} onChange={(event) => setInviteForm({ ...inviteForm, fullName: event.target.value })} /></label>
              <label>Email<input required type="email" maxLength={254} value={inviteForm.email} onChange={(event) => setInviteForm({ ...inviteForm, email: event.target.value })} /></label>
              <label>Phone<input type="tel" value={inviteForm.phone} onChange={(event) => setInviteForm({ ...inviteForm, phone: event.target.value })} /></label>
              <label>Vehicle<input maxLength={60} value={inviteForm.vehicleType} onChange={(event) => setInviteForm({ ...inviteForm, vehicleType: event.target.value })} placeholder="Motorcycle, bicycle…" /></label>
              <button type="submit" disabled={inviting}>{inviting ? "Creating…" : "Create invitation"}</button>
              {inviteUrl && <div className="live-rider-invite-link"><strong>Copy this one-time link and send it to the rider securely. It expires in 7 days.</strong><input readOnly value={inviteUrl} onFocus={(event) => event.target.select()} /><button type="button" onClick={() => { if (navigator.clipboard) navigator.clipboard.writeText(inviteUrl).catch(() => {}); }}>Copy link</button></div>}
            </form>}
            {riders.length ? <div className="live-rider-list">{riders.map((rider) => (
              <article className="live-rider-card" key={rider.id}>
                <strong>{rider.name}</strong><span>{rider.vehicle}</span>
                <a href={`tel:${rider.phone}`}><Phone size={14} />{rider.phone || "Phone not set"}</a>
                <span className={`live-rider-status ${rider.status === "Active" ? "is-active" : ""}`}>{rider.status}</span>
              </article>
            ))}</div> : <p className="live-delivery-empty">No rider accounts have been added to this restaurant.</p>}
            <p className="live-delivery-help">Invitees set their own password through a one-time link. Inactive invitations cannot receive delivery assignments.</p>
          </section>

          <section className="live-delivery-panel">
            <h2><Truck size={20} /> Orders needing delivery</h2>
            {deliveries.length ? <div className="live-assignment-list">{deliveries.map((delivery) => (
              <article className="live-assignment-card" key={delivery.id || delivery.orderId}>
                <div className="live-assignment-heading"><div><span>ORDER</span><strong>{delivery.order}</strong></div><span className="live-assignment-status">{delivery.status}</span></div>
                <p><strong>{delivery.customer}</strong> · {delivery.phone}</p>
                <p><MapPin size={15} /> {delivery.address}{delivery.landmark ? ` · ${delivery.landmark}` : ""}</p>
                {delivery.instructions && <p className="live-delivery-help">Instructions: {delivery.instructions}</p>}
                {Number.isFinite(Number(delivery.latitude)) && Number.isFinite(Number(delivery.longitude)) && (
                  <a target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${delivery.latitude},${delivery.longitude}`)}`}>Open map pin</a>
                )}
                {delivery.statusCode === "unassigned" ? (
                  <div className="live-assignment-controls">
                    <select aria-label={`Choose rider for ${delivery.order}`} value={selectedRiders[delivery.orderId] || ""} onChange={(event) => setSelectedRiders((current) => ({ ...current, [delivery.orderId]: event.target.value }))}>
                      <option value="">Select active rider</option>
                      {activeRiders.map((rider) => <option key={rider.id} value={rider.id}>{rider.name} · {rider.vehicle}</option>)}
                    </select>
                    <button type="button" disabled={!selectedRiders[delivery.orderId]} onClick={() => assign(delivery.orderId)}>Assign Rider</button>
                  </div>
                ) : <p className="live-delivery-help">Rider: {delivery.rider} · {delivery.status}</p>}
              </article>
            ))}</div> : <p className="live-delivery-empty">No ready orders need delivery assignment.</p>}
          </section>
        </>
      )}
    </section>
  );
}
