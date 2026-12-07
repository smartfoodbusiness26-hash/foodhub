import { useCallback, useEffect, useState } from "react";
import { Bike, CheckCircle, MapPin, Navigation, Package, Phone, RefreshCw } from "lucide-react";
import "./LiveDeliveries.css";

export default function LiveDeliveries({ variant = "deliveries" }) {
  const [deliveries, setDeliveries] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/rider/deliveries", { credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Deliveries could not be loaded.");
      setDeliveries(result.deliveries);
      setError("");
    } catch (cause) {
      setError(cause.message || "Deliveries could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 15000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [refresh]);

  async function updateStatus(delivery, status) {
    if (status === "cancelled" && !window.confirm("Decline this delivery assignment?")) return;
    setSavingId(delivery.id);
    try {
      const response = await fetch(`/api/rider/deliveries/${encodeURIComponent(delivery.id)}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Delivery status could not be updated.");
      setDeliveries((current) => current.map((item) => item.id === delivery.id ? result.delivery : item));
      setError("");
    } catch (cause) {
      setError(cause.message || "Delivery status could not be updated.");
    } finally {
      setSavingId(null);
    }
  }

  const activeCount = deliveries.filter((delivery) => !["delivered", "cancelled", "failed"].includes(delivery.statusCode)).length;
  const completedCount = deliveries.filter((delivery) => delivery.statusCode === "delivered").length;
  const visibleDeliveries = variant === "history"
    ? deliveries.filter((delivery) => ["delivered", "cancelled", "failed"].includes(delivery.statusCode))
    : deliveries;

  return (
    <section className="live-rider-page">
      <header className="live-rider-header">
        <div><h1>{variant === "dashboard" ? "Rider Dashboard" : variant === "history" ? "Delivery History" : "My Deliveries"}</h1><p>{variant === "history" ? "Review completed and declined delivery assignments." : "View your assigned restaurant deliveries and update each handoff."}</p></div>
        <button type="button" onClick={refresh}><RefreshCw size={17} /> Refresh</button>
      </header>
      <div className="live-rider-stats">
        <div><Bike size={20} /><span>Active deliveries</span><strong>{activeCount}</strong></div>
        <div><CheckCircle size={20} /><span>Delivered</span><strong>{completedCount}</strong></div>
      </div>
      {error && <p className="live-rider-error" role="alert">{error}</p>}
      {loading ? <p className="live-rider-empty">Loading your assignments…</p> : visibleDeliveries.length ? (
        <div className="live-rider-list">{visibleDeliveries.map((delivery) => {
          const statusActions = {
            assigned: [["Accept Delivery", "accepted"], ["Decline", "cancelled"]],
            accepted: [["Mark as Picked Up", "picked_up"]],
            picked_up: [["Mark as Delivered", "delivered"]],
          }[delivery.statusCode] || [];
          const actions = variant === "history" ? [] : statusActions;
          const destination = Number.isFinite(Number(delivery.latitude)) && Number.isFinite(Number(delivery.longitude))
            ? `${delivery.latitude},${delivery.longitude}` : delivery.address;
          return (
            <article className="live-rider-card" key={delivery.id}>
              <header><div><span>ORDER NUMBER</span><strong>{delivery.order}</strong></div><span className={`live-rider-delivery-status ${delivery.statusCode}`}>{delivery.status}</span></header>
              <div className="live-rider-customer"><strong>{delivery.customer}</strong><a href={`tel:${delivery.phone}`}><Phone size={14} />{delivery.phone}</a></div>
              <p><MapPin size={16} /> {delivery.address}{delivery.landmark ? ` · ${delivery.landmark}` : ""}</p>
              {delivery.instructions && <p className="live-rider-instructions">Instructions: {delivery.instructions}</p>}
              <div className="live-rider-order-items"><Package size={16} />{delivery.items.map((item) => `${item.quantity} × ${item.name}`).join(", ")}</div>
              <div className="live-rider-actions">
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`} target="_blank" rel="noreferrer"><Navigation size={16} /> Navigate</a>
                {actions.map(([label, status]) => <button key={status} disabled={savingId === delivery.id} className={status === "cancelled" ? "secondary" : "primary"} onClick={() => updateStatus(delivery, status)}>{savingId === delivery.id ? "Saving…" : label}</button>)}
                {delivery.statusCode === "delivered" && <span className="live-rider-done"><CheckCircle size={16} /> Delivery completed</span>}
              </div>
            </article>
          );
        })}</div>
      ) : <p className="live-rider-empty">{variant === "history" ? "No completed deliveries are in your history yet." : "No delivery assignments have been made to your rider account."}</p>}
    </section>
  );
}
