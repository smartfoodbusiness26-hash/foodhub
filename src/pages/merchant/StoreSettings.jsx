
import { useEffect, useState } from "react";
import {
  Store,
  MapPin,
  Phone,
  Clock,
  ImagePlus,
  Save,
  Power,
  Truck,
  Calculator,
  Percent,
} from "lucide-react";

import RestaurantMap from "../../components/RestaurantMap";
import "./StoreSettings.css";

const STORAGE_KEY = "foodhub_merchant_store_settings";

const defaultSettings = {
  name: "My Restaurant",
  description: "Delicious meals prepared fresh every day.",
  phone: "09171234567",
  email: "restaurant@example.com",
  address: "Enter your restaurant address",
  city: "Labason, Zamboanga del Norte",
  restaurantLatitude: "",
  restaurantLongitude: "",
  openingTime: "09:00",
  closingTime: "21:00",
  deliveryEnabled: true,
  storeOpen: true,

  baseDeliveryFee: 30,
  includedDistanceKm: 1,
  additionalFeePerKm: 10,
  minimumDeliveryFee: 30,
  maximumDeliveryFee: 150,
};

function loadSettings() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      return {
        ...defaultSettings,
        ...JSON.parse(saved),
      };
    }
  } catch (error) {
    console.error("Unable to load store settings:", error);
  }

  return defaultSettings;
}

function formatCurrency(amount) {
  return `₱${Number(amount).toFixed(2)}`;
}

function calculateDeliveryFee(settings, distance) {
  const extraDistance = Math.max(
    0,
    distance - Number(settings.includedDistanceKm)
  );

  const calculatedFee =
    Number(settings.baseDeliveryFee) +
    extraDistance * Number(settings.additionalFeePerKm);

  const minimum = Number(settings.minimumDeliveryFee);
  const maximum = Number(settings.maximumDeliveryFee);

  return (
    Math.round(
      Math.min(maximum, Math.max(minimum, calculatedFee)) * 100
    ) / 100
  );
}

function DemoStoreSettings() {
  const [settings, setSettings] = useState(loadSettings);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [previewDistance, setPreviewDistance] = useState(3);

  function updateSetting(field, value) {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaved(false);
    setError("");
  }

  function handleSave(event) {
    event.preventDefault();

    if (
      Number(settings.baseDeliveryFee) < 0 ||
      Number(settings.includedDistanceKm) < 0 ||
      Number(settings.additionalFeePerKm) < 0 ||
      Number(settings.minimumDeliveryFee) < 0 ||
      Number(settings.maximumDeliveryFee) < 0
    ) {
      setError("Delivery pricing values cannot be negative.");
      return;
    }

    if (
      Number(settings.minimumDeliveryFee) >
      Number(settings.maximumDeliveryFee)
    ) {
      setError(
        "Minimum delivery fee cannot be greater than maximum delivery fee."
      );
      return;
    }

    const latitude = settings.restaurantLatitude;
    const longitude = settings.restaurantLongitude;

    if ((latitude === "") !== (longitude === "")) {
      setError(
        "Please enter both restaurant latitude and longitude."
      );
      return;
    }

    if (latitude !== "" && longitude !== "") {
      const lat = Number(latitude);
      const lng = Number(longitude);

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        setError(
          "Please enter valid latitude and longitude coordinates."
        );
        return;
      }
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      setSaved(true);
      setError("");
    } catch (saveError) {
      console.error("Unable to save store settings:", saveError);
      setError("Unable to save settings. Please try again.");
    }
  }

  const previewFee = calculateDeliveryFee(
    settings,
    Number(previewDistance) || 0
  );

  const totalCentavos = Math.round(previewFee * 100);
  const foodHubCentavos = Math.round(totalCentavos * 0.2);
  const riderCentavos = totalCentavos - foodHubCentavos;

  return (
    <div className="merchant-settings-page">
      <div className="settings-welcome">
        <div>
          <h2>Store Settings</h2>
          <p>
            Manage your restaurant information and operating preferences.
          </p>
        </div>
      </div>

      {/* STORE STATUS */}

      <div className="settings-status-card">
        <div className="settings-status-info">
          <div className="settings-status-icon">
            <Store size={23} />
          </div>

          <div>
            <h3>Store Status</h3>
            <p>
              {settings.storeOpen
                ? "Your restaurant is currently accepting orders."
                : "Your restaurant is currently not accepting orders."}
            </p>
          </div>
        </div>

        <button
          type="button"
          className={`settings-status-toggle ${
            settings.storeOpen ? "open" : "closed"
          }`}
          onClick={() =>
            updateSetting("storeOpen", !settings.storeOpen)
          }
        >
          <Power size={16} />
          {settings.storeOpen ? "Store Open" : "Store Closed"}
        </button>
      </div>

      <form onSubmit={handleSave}>
        {/* RESTAURANT INFORMATION */}

        <div className="settings-section">
          <div className="settings-section-heading">
            <Store size={20} />
            <div>
              <h3>Restaurant Information</h3>
              <p>Basic information customers will see on your store.</p>
            </div>
          </div>

          <div className="settings-image-upload">
            <div className="settings-image-placeholder">
              <ImagePlus size={30} />
              <span>Restaurant Logo</span>
            </div>

            <div>
              <strong>Restaurant Branding</strong>
              <p>
                Your restaurant logo and cover photo will be displayed
                on your ordering website.
              </p>
              <small>Image upload will be connected later.</small>
            </div>
          </div>

          <div className="settings-form-group">
            <label>Restaurant Name</label>
            <input
              type="text"
              value={settings.name}
              onChange={(event) =>
                updateSetting("name", event.target.value)
              }
              required
            />
          </div>

          <div className="settings-form-group">
            <label>Restaurant Description</label>
            <textarea
              value={settings.description}
              onChange={(event) =>
                updateSetting("description", event.target.value)
              }
              rows="3"
            />
          </div>
        </div>

        {/* CONTACT INFORMATION */}

        <div className="settings-section">
          <div className="settings-section-heading">
            <Phone size={20} />
            <div>
              <h3>Contact Information</h3>
              <p>How customers can contact your restaurant.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <div className="settings-form-group">
              <label>Contact Number</label>
              <input
                type="tel"
                value={settings.phone}
                onChange={(event) =>
                  updateSetting("phone", event.target.value)
                }
                placeholder="09XXXXXXXXX"
              />
            </div>

            <div className="settings-form-group">
              <label>Email Address</label>
              <input
                type="email"
                value={settings.email}
                onChange={(event) =>
                  updateSetting("email", event.target.value)
                }
                placeholder="restaurant@example.com"
              />
            </div>
          </div>
        </div>

        {/* RESTAURANT LOCATION */}

        <div className="settings-section">
          <div className="settings-section-heading">
            <MapPin size={20} />
            <div>
              <h3>Restaurant Location</h3>
              <p>
                Set your restaurant's exact location for delivery
                distance calculations.
              </p>
            </div>
          </div>

          <div className="settings-form-group">
            <label>Street Address</label>
            <input
              type="text"
              value={settings.address}
              onChange={(event) =>
                updateSetting("address", event.target.value)
              }
              placeholder="Building, street, barangay"
            />
          </div>

          <div className="settings-form-group">
            <label>City / Municipality and Province</label>
            <input
              type="text"
              value={settings.city}
              onChange={(event) =>
                updateSetting("city", event.target.value)
              }
            />
          </div>

          <div className="settings-demo-notice">
            <strong>Restaurant map coordinates</strong>
            <p>
              Enter your restaurant's latitude and longitude. You can
              find these coordinates by opening Google Maps, locating
              your restaurant, and clicking or tapping its exact
              position.
            </p>
          </div>

          <div className="settings-form-grid">
            <div className="settings-form-group">
              <label>Latitude</label>
              <input
                type="number"
                step="any"
                min="-90"
                max="90"
                value={settings.restaurantLatitude}
                onChange={(event) =>
                  updateSetting(
                    "restaurantLatitude",
                    event.target.value
                  )
                }
                placeholder="Example: 8.123456"
              />
            </div>

            <div className="settings-form-group">
              <label>Longitude</label>
              <input
                type="number"
                step="any"
                min="-180"
                max="180"
                value={settings.restaurantLongitude}
                onChange={(event) =>
                  updateSetting(
                    "restaurantLongitude",
                    event.target.value
                  )
                }
                placeholder="Example: 122.345678"
              />
            </div>
          </div>

          <RestaurantMap
            latitude={settings.restaurantLatitude}
            longitude={settings.restaurantLongitude}
            onLocationChange={(location) => {
              updateSetting(
                "restaurantLatitude",
                location.latitude
              );
              updateSetting(
                "restaurantLongitude",
                location.longitude
              );
            }}
          />
        </div>

        {/* OPERATING HOURS */}

        <div className="settings-section">
          <div className="settings-section-heading">
            <Clock size={20} />
            <div>
              <h3>Operating Hours</h3>
              <p>
                Set your restaurant's daily opening and closing times.
              </p>
            </div>
          </div>

          <div className="settings-form-grid">
            <div className="settings-form-group">
              <label>Opening Time</label>
              <input
                type="time"
                value={settings.openingTime}
                onChange={(event) =>
                  updateSetting("openingTime", event.target.value)
                }
              />
            </div>

            <div className="settings-form-group">
              <label>Closing Time</label>
              <input
                type="time"
                value={settings.closingTime}
                onChange={(event) =>
                  updateSetting("closingTime", event.target.value)
                }
              />
            </div>
          </div>
        </div>

        {/* DELIVERY SETTINGS */}

        <div className="settings-section">
          <div className="settings-section-heading">
            <Truck size={20} />
            <div>
              <h3>Delivery Settings</h3>
              <p>
                Control whether customers can order for delivery.
              </p>
            </div>
          </div>

          <div className="settings-option-row">
            <div>
              <strong>Enable Delivery</strong>
              <p>Allow customers to place delivery orders.</p>
            </div>

            <label className="settings-switch">
              <input
                type="checkbox"
                checked={settings.deliveryEnabled}
                onChange={(event) =>
                  updateSetting(
                    "deliveryEnabled",
                    event.target.checked
                  )
                }
              />
              <span className="settings-switch-slider" />
            </label>
          </div>
        </div>

        {/* DELIVERY FEE CONFIGURATION */}

        <div className="settings-section">
          <div className="settings-section-heading">
            <Calculator size={20} />
            <div>
              <h3>Delivery Fee Configuration</h3>
              <p>
                Set your restaurant's hybrid delivery pricing.
              </p>
            </div>
          </div>

          <div className="settings-demo-notice">
            <strong>How hybrid pricing works:</strong>
            <p>
              Customers pay a base delivery fee that includes an initial
              distance. Additional kilometers increase the delivery fee,
              subject to your minimum and maximum limits.
            </p>
          </div>

          <div className="settings-form-grid">
            <div className="settings-form-group">
              <label>Base Delivery Fee (₱)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={settings.baseDeliveryFee}
                onChange={(event) =>
                  updateSetting(
                    "baseDeliveryFee",
                    event.target.value
                  )
                }
                required
              />
              <small>Starting delivery charge.</small>
            </div>

            <div className="settings-form-group">
              <label>Included Distance (km)</label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={settings.includedDistanceKm}
                onChange={(event) =>
                  updateSetting(
                    "includedDistanceKm",
                    event.target.value
                  )
                }
                required
              />
              <small>Distance covered by the base fee.</small>
            </div>

            <div className="settings-form-group">
              <label>Additional Fee per km (₱)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={settings.additionalFeePerKm}
                onChange={(event) =>
                  updateSetting(
                    "additionalFeePerKm",
                    event.target.value
                  )
                }
                required
              />
              <small>Charge for each additional kilometer.</small>
            </div>

            <div className="settings-form-group">
              <label>Minimum Delivery Fee (₱)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={settings.minimumDeliveryFee}
                onChange={(event) =>
                  updateSetting(
                    "minimumDeliveryFee",
                    event.target.value
                  )
                }
                required
              />
              <small>Lowest delivery charge allowed.</small>
            </div>

            <div className="settings-form-group">
              <label>Maximum Delivery Fee (₱)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={settings.maximumDeliveryFee}
                onChange={(event) =>
                  updateSetting(
                    "maximumDeliveryFee",
                    event.target.value
                  )
                }
                required
              />
              <small>Highest delivery charge allowed.</small>
            </div>
          </div>

          {/* DELIVERY FEE DISTRIBUTION */}

          <div
            style={{
              marginTop: "24px",
              padding: "18px",
              border: "1px solid #e5e7eb",
              borderRadius: "12px",
            }}
          >
            <div className="settings-section-heading">
              <Percent size={20} />
              <div>
                <h3>Delivery Fee Distribution</h3>
                <p>
                  FoodHub's standard delivery commission arrangement.
                </p>
              </div>
            </div>

            <div className="settings-form-grid">
              <div>
                <strong style={{ color: "#16a34a", fontSize: "25px" }}>
                  80%
                </strong>
                <p>Delivery rider earnings</p>
              </div>

              <div>
                <strong style={{ color: "#2563eb", fontSize: "25px" }}>
                  20%
                </strong>
                <p>FoodHub platform commission</p>
              </div>
            </div>

            <small>
              These percentages are controlled by FoodHub and cannot
              be changed by individual restaurants.
            </small>
          </div>

          {/* DELIVERY FEE CALCULATOR */}

          <div
            style={{
              marginTop: "24px",
              padding: "20px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
            }}
          >
            <h3 style={{ marginTop: 0 }}>
              Delivery Fee Calculator Preview
            </h3>

            <div className="settings-form-group">
              <label>Test Delivery Distance (km)</label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={previewDistance}
                onChange={(event) =>
                  setPreviewDistance(event.target.value)
                }
              />
            </div>

            <div
              style={{
                marginTop: "18px",
                padding: "16px",
                background: "#ffffff",
                borderRadius: "10px",
              }}
            >
              <small>Customer Delivery Charge</small>
              <h2
                style={{
                  margin: "6px 0 16px",
                  fontSize: "30px",
                }}
              >
                {formatCurrency(previewFee)}
              </h2>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                  marginBottom: "10px",
                }}
              >
                <span>Rider receives (80%)</span>
                <strong style={{ color: "#16a34a" }}>
                  {formatCurrency(riderCentavos / 100)}
                </strong>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <span>FoodHub receives (20%)</span>
                <strong style={{ color: "#2563eb" }}>
                  {formatCurrency(foodHubCentavos / 100)}
                </strong>
              </div>
            </div>

            <small
              style={{
                display: "block",
                marginTop: "12px",
                color: "#64748b",
              }}
            >
              This is a pricing preview. Actual road-distance calculation,
              checkout charging, rider earnings and commission ledger
              integration will be connected in later steps.
            </small>
          </div>
        </div>

        {/* SAVE SETTINGS */}

        {error && (
          <div
            style={{
              padding: "12px",
              marginBottom: "15px",
              color: "#b91c1c",
              background: "#fef2f2",
              borderRadius: "8px",
            }}
          >
            {error}
          </div>
        )}

        <div className="settings-save-area">
          {saved && (
            <span className="settings-saved-message">
              Settings saved successfully in this browser.
            </span>
          )}

          <button type="submit" className="settings-save-button">
            <Save size={17} />
            Save Changes
          </button>
        </div>
      </form>

      <div className="settings-demo-notice">
        <strong>Development Preview:</strong> Store and delivery pricing
        settings are saved in this browser's local storage. Restaurant
        coordinates are supported. Interactive map selection, permanent
        database storage, customer checkout integration, road-distance
        calculation, and actual payment settlement will be implemented later.
      </div>
    </div>
  );
}

function LiveStoreSettings() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/merchant/settings", { credentials: "same-origin" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Store settings could not be loaded.");
        if (active) setSettings(result.settings);
      })
      .catch((cause) => { if (active) setMessage(cause.message || "Store settings could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function update(field, value) {
    setSettings((current) => ({ ...current, [field]: value }));
    setMessage("");
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/merchant/settings", {
        method: "PATCH", credentials: "same-origin", headers: { "content-type": "application/json" },
        body: JSON.stringify(settings),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Store settings could not be saved.");
      setMessage("Store settings saved.");
    } catch (cause) {
      setMessage(cause.message || "Store settings could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="merchant-settings-page"><p>Loading store settings…</p></div>;
  if (!settings) return <div className="merchant-settings-page"><p role="alert">{message || "Store settings are unavailable."}</p></div>;

  return (
    <div className="merchant-settings-page">
      <div className="settings-welcome"><div><h2>Store Settings</h2><p>Update your public restaurant information and ordering availability.</p></div></div>
      <form className="live-store-settings" onSubmit={save}>
        <label>Restaurant name<input required maxLength={120} value={settings.name || ""} onChange={(event) => update("name", event.target.value)} /></label>
        <label>Store slug<input value={settings.slug || ""} readOnly /></label>
        <label className="full-width">Description<textarea maxLength={1000} value={settings.description || ""} onChange={(event) => update("description", event.target.value)} /></label>
        <label>Phone<input maxLength={30} value={settings.phone || ""} onChange={(event) => update("phone", event.target.value)} /></label>
        <label className="full-width">Address<input maxLength={500} value={settings.address || ""} onChange={(event) => update("address", event.target.value)} /></label>
        <label>Latitude<input type="number" step="any" min="-90" max="90" value={settings.latitude ?? ""} onChange={(event) => update("latitude", event.target.value)} /></label>
        <label>Longitude<input type="number" step="any" min="-180" max="180" value={settings.longitude ?? ""} onChange={(event) => update("longitude", event.target.value)} /></label>
        <fieldset className="full-width"><legend>Ordering options</legend>
          <label><input type="checkbox" checked={settings.ordering_enabled} onChange={(event) => update("ordering_enabled", event.target.checked)} /> Store is accepting orders</label>
          <label><input type="checkbox" checked={settings.accepts_pickup} onChange={(event) => update("accepts_pickup", event.target.checked)} /> Pickup orders</label>
          <label><input type="checkbox" checked={settings.accepts_merchant_delivery} onChange={(event) => update("accepts_merchant_delivery", event.target.checked)} /> Merchant delivery orders</label>
        </fieldset>
        <div className="full-width live-store-actions">{message && <p role="status">{message}</p>}<button disabled={saving} type="submit">{saving ? "Saving…" : "Save store settings"}</button></div>
      </form>
    </div>
  );
}

function StoreSettings() {
  const demo = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";
  return demo ? <DemoStoreSettings /> : <LiveStoreSettings />;
}

export default StoreSettings;
