
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Store,
  Plus,
  MoreHorizontal,
  MapPin,
  Eye,
  Filter,
} from "lucide-react";
import "./Restaurants.css";

const demoRestaurants = [
  {
    id: "FH-001",
    name: "Sample Restaurant One",
    owner: "Restaurant Owner",
    location: "Manila, Philippines",
    plan: "Hybrid Plan",
    status: "Active",
  },
  {
    id: "FH-002",
    name: "Sample Restaurant Two",
    owner: "Restaurant Owner",
    location: "Quezon City, Philippines",
    plan: "Hybrid Plan",
    status: "Pending",
  },
  {
    id: "FH-003",
    name: "Sample Restaurant Three",
    owner: "Restaurant Owner",
    location: "Cebu City, Philippines",
    plan: "Hybrid Plan",
    status: "Suspended",
  },
];

function DemoRestaurants() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const filteredRestaurants = demoRestaurants.filter((restaurant) => {
    const matchesSearch =
      restaurant.name.toLowerCase().includes(search.toLowerCase()) ||
      restaurant.id.toLowerCase().includes(search.toLowerCase()) ||
      restaurant.owner.toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" || restaurant.status === filter;

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="restaurants-page">
      <div className="restaurants-heading">
        <div>
          <h2>Restaurant Management</h2>
          <p>Manage restaurants registered on the FoodHub platform.</p>
        </div>

        <button className="add-restaurant-button" disabled>
          <Plus size={18} />
          Add Restaurant
        </button>
      </div>

      <div className="restaurant-summary">
        <div className="restaurant-summary-card">
          <Store size={22} />
          <div>
            <span>Total Restaurants</span>
            <strong>3</strong>
          </div>
        </div>

        <div className="restaurant-summary-card">
          <div className="summary-dot active-dot" />
          <div>
            <span>Active</span>
            <strong>1</strong>
          </div>
        </div>

        <div className="restaurant-summary-card">
          <div className="summary-dot pending-dot" />
          <div>
            <span>Pending</span>
            <strong>1</strong>
          </div>
        </div>

        <div className="restaurant-summary-card">
          <div className="summary-dot suspended-dot" />
          <div>
            <span>Suspended</span>
            <strong>1</strong>
          </div>
        </div>
      </div>

      <section className="restaurants-panel">
        <div className="restaurants-toolbar">
          <div>
            <h3>Registered Restaurants</h3>
            <p>Restaurant accounts and subscription information</p>
          </div>

          <div className="restaurant-search">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search restaurants..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        <div className="restaurant-filters">
          <Filter size={16} />

          {["All", "Active", "Pending", "Suspended"].map((status) => (
            <button
              key={status}
              className={filter === status ? "selected" : ""}
              onClick={() => setFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="restaurant-table-wrapper">
          <table className="restaurant-table">
            <thead>
              <tr>
                <th>Restaurant</th>
                <th>Restaurant ID</th>
                <th>Location</th>
                <th>Subscription</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredRestaurants.map((restaurant) => (
                <tr key={restaurant.id}>
                  <td>
                    <div className="restaurant-name-cell">
                      <div className="restaurant-avatar">
                        <Store size={19} />
                      </div>
                      <div>
                        <strong>{restaurant.name}</strong>
                        <small>{restaurant.owner}</small>
                      </div>
                    </div>
                  </td>

                  <td>{restaurant.id}</td>

                  <td>
                    <span className="restaurant-location">
                      <MapPin size={14} />
                      {restaurant.location}
                    </span>
                  </td>

                  <td>{restaurant.plan}</td>

                  <td>
                    <span
                      className={`restaurant-status ${restaurant.status.toLowerCase()}`}
                    >
                      {restaurant.status}
                    </span>
                  </td>

                  <td>
                    <button
                      className="restaurant-action"
                      title="View restaurant"
                      onClick={() =>
                        alert(
                          "This is a demonstration page. Restaurant details will be connected later."
                        )
                      }
                    >
                      <Eye size={17} />
                    </button>

                    <button
                      className="restaurant-action"
                      title="More options"
                      onClick={() =>
                        alert("Restaurant management actions will be added later.")
                      }
                    >
                      <MoreHorizontal size={18} />
                    </button>
                  </td>
                </tr>
              ))}

              {filteredRestaurants.length === 0 && (
                <tr>
                  <td colSpan="6" className="no-restaurants">
                    No matching restaurants found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="restaurant-table-footer">
          Showing {filteredRestaurants.length} of 3 demonstration restaurants
        </div>
      </section>
    </div>
  );
}

function LiveRestaurants() {
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [form, setForm] = useState({ restaurantName: "", slug: "", ownerName: "", email: "", phone: "", address: "" });

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/restaurants", { credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Restaurant records could not be loaded.");
      setRestaurants(result.restaurants || []);
      setError("");
    } catch (cause) {
      setError(cause.message || "Restaurant records could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  async function createRestaurant(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/restaurants", {
        method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Restaurant invitation could not be created.");
      setInviteUrl(result.invitation.inviteUrl);
      setForm({ restaurantName: "", slug: "", ownerName: "", email: "", phone: "", address: "" });
      await refresh();
    } catch (cause) {
      setError(cause.message || "Restaurant invitation could not be created.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(restaurant, status) {
    if (!window.confirm(`Change ${restaurant.name} to ${status}?`)) return;
    try {
      const response = await fetch(`/api/admin/restaurants/${restaurant.id}`, {
        method: "PATCH", credentials: "same-origin", headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Restaurant status could not be updated.");
      await refresh();
    } catch (cause) {
      setError(cause.message || "Restaurant status could not be updated.");
    }
  }

  return (
    <div className="restaurants-page">
      <header className="restaurants-live-header"><div><h1>Restaurants</h1><p>Invite restaurant owners and control storefront availability.</p></div><button type="button" onClick={() => { setFormOpen((open) => !open); setInviteUrl(""); }}>Invite restaurant</button></header>
      {error && <p className="restaurants-live-error" role="alert">{error}</p>}
      {formOpen && <section className="restaurants-live-panel">
        <h2>Restaurant and owner details</h2>
        <form className="restaurants-live-form" onSubmit={createRestaurant}>
          {[["restaurantName", "Restaurant name"], ["slug", "Store URL slug"], ["ownerName", "Owner full name"], ["email", "Owner email"], ["phone", "Phone"], ["address", "Address"]].map(([field, label]) => (
            <label key={field}>{label}<input required={!["phone", "address"].includes(field)} type={field === "email" ? "email" : "text"} maxLength={field === "address" ? 500 : 254} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} /></label>
          ))}
          <p className="restaurants-live-help">A one-time owner setup link is created below. Copy it and deliver it securely; it expires in 7 days.</p>
          <button type="submit" disabled={saving}>{saving ? "Creating…" : "Create restaurant invitation"}</button>
        </form>
        {inviteUrl && <div className="restaurants-live-invite"><strong>Owner setup link</strong><input readOnly value={inviteUrl} onFocus={(event) => event.target.select()} /><button type="button" onClick={() => { if (navigator.clipboard) navigator.clipboard.writeText(inviteUrl).catch(() => {}); }}>Copy link</button><p>The restaurant stays pending until you activate it. Activate billing separately under Subscriptions.</p></div>}
      </section>}
      <section className="restaurants-live-panel">
        <div className="restaurants-live-table-wrap"><table className="restaurants-live-table">
          <thead><tr><th>Restaurant</th><th>Owner</th><th>Store</th><th>Subscription</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{loading ? <tr><td colSpan="6">Loading restaurants…</td></tr> : restaurants.map((restaurant) => <tr key={restaurant.id}>
            <td><strong>{restaurant.name}</strong><small>{restaurant.address || "Address not set"}</small></td>
            <td>{restaurant.owner_name || "Invitation pending"}<small>{restaurant.owner_email || ""}</small></td>
            <td>{restaurant.slug}</td><td>{restaurant.subscription_status || "Not activated"}</td>
            <td><span className={`restaurant-live-status ${restaurant.status}`}>{restaurant.status}</span></td>
            <td>{restaurant.status === "closed" ? "Closed" : <button type="button" onClick={() => changeStatus(restaurant, restaurant.status === "active" ? "suspended" : "active")}>{restaurant.status === "active" ? "Suspend" : "Activate"}</button>}</td>
          </tr>)}
          {!loading && restaurants.length === 0 && <tr><td colSpan="6">No restaurants have been invited yet.</td></tr>}</tbody>
        </table></div>
      </section>
    </div>
  );
}

export default function Restaurants() {
  const demo = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";
  return demo ? <DemoRestaurants /> : <LiveRestaurants />;
}
