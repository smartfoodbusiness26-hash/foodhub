
import { useEffect, useState } from "react";
import {
  Building2,
  UserRound,
  Wallet,
  CreditCard,
  Settings,
  Save,
  ShieldCheck,
  Percent,
  History,
  Truck,
} from "lucide-react";

import "./SystemSettings.css";

const SETTINGS_KEY = "foodhub_platform_settings";
const HISTORY_KEY = "foodhub_pricing_history";
const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";

const defaultSettings = {
  platformName: "FoodHub",
  platformEmail: "support@foodhub.com",
  platformPhone: "",
  platformDescription: "Restaurant Ordering Platform",

  adminName: "Administrator",
  adminEmail: "",

  gcashName: "",
  gcashNumber: "",
  gcashInstructions:
    "Please send your payment to our official GCash account.",

  monthlySubscription: "199",
  transactionFee: "1",
  gracePeriod: "5",

  riderDeliveryShare: "80",
  foodhubDeliveryShare: "20",

  maintenanceMode: false,
  allowNewRegistrations: true,
  emailNotifications: true,
};

function loadSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    return saved
      ? { ...defaultSettings, ...JSON.parse(saved) }
      : defaultSettings;
  } catch {
    return defaultSettings;
  }
}

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
  } catch {
    return [];
  }
}

function SystemSettings() {
  const [settings, setSettings] = useState(loadSettings);
  const [history, setHistory] = useState(loadHistory);
  const [activeTab, setActiveTab] = useState("Platform Information");

  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    let active = true;
    fetch("/api/admin/billing/settings", { credentials: "same-origin" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "GCash settings could not be loaded.");
        if (active) setSettings((previous) => ({
          ...previous,
          gcashName: payload.settings.account_holder_display || "",
          gcashNumber: payload.settings.gcash_mobile_number || "",
          gcashInstructions: payload.settings.payment_instructions || "",
        }));
      })
      .catch((error) => {
        if (active) setSaveMessage(error.message || "GCash settings could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  const tabs = [
    { name: "Platform Information", icon: Building2 },
    { name: "Administrator Account", icon: UserRound },
    { name: "GCash Payment Settings", icon: Wallet },
    { name: "Subscription & Billing", icon: CreditCard },
    { name: "Platform Preferences", icon: Settings },
  ];

  function updateSetting(name, value) {
    setSettings((previous) => ({
      ...previous,
      [name]: value,
    }));

    setSaveMessage("");
  }

  async function handleSave() {
    const subscription = Number(settings.monthlySubscription);
    const transactionFee = Number(settings.transactionFee);
    const gracePeriod = Number(settings.gracePeriod);
    const riderShare = Number(settings.riderDeliveryShare);
    const foodhubShare = Number(settings.foodhubDeliveryShare);

    if (
      !Number.isFinite(subscription) ||
      subscription < 0
    ) {
      alert("Please enter a valid monthly subscription price.");
      return;
    }

    if (
      !Number.isFinite(transactionFee) ||
      transactionFee < 0 ||
      transactionFee > 100
    ) {
      alert("Transaction fee must be between 0% and 100%.");
      return;
    }

    if (
      !Number.isFinite(gracePeriod) ||
      gracePeriod < 0
    ) {
      alert("Please enter a valid grace period.");
      return;
    }

    if (
      !Number.isFinite(riderShare) ||
      !Number.isFinite(foodhubShare) ||
      riderShare < 0 ||
      foodhubShare < 0 ||
      riderShare > 100 ||
      foodhubShare > 100
    ) {
      alert("Delivery shares must each be between 0% and 100%.");
      return;
    }

    if (Math.abs(riderShare + foodhubShare - 100) > 0.000001) {
      alert(
        "Rider and FoodHub delivery shares must total exactly 100%."
      );
      return;
    }

    if (!DEMO_MODE) {
      try {
        const response = await fetch("/api/admin/billing/settings", {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            account_holder_display: settings.gcashName,
            gcash_mobile_number: settings.gcashNumber,
            payment_instructions: settings.gcashInstructions,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "GCash settings could not be saved.");
      } catch (error) {
        setSaveMessage(error.message || "Unable to save GCash settings.");
        return;
      }
    }

    const previousSettings = loadSettings();
    const updatedSettings = { ...settings };

    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify(updatedSettings)
      );

      const pricingFields = [
        {
          key: "monthlySubscription",
          label: "Monthly Subscription",
          suffix: "",
          prefix: "₱",
        },
        {
          key: "transactionFee",
          label: "Food Transaction Fee",
          suffix: "%",
          prefix: "",
        },
        {
          key: "riderDeliveryShare",
          label: "Rider Delivery Share",
          suffix: "%",
          prefix: "",
        },
        {
          key: "foodhubDeliveryShare",
          label: "FoodHub Delivery Share",
          suffix: "%",
          prefix: "",
        },
      ];

      const changes = pricingFields
        .filter(
          (field) =>
            String(previousSettings[field.key]) !==
            String(updatedSettings[field.key])
        )
        .map((field) => ({
          setting: field.label,
          oldValue:
            field.prefix +
            previousSettings[field.key] +
            field.suffix,
          newValue:
            field.prefix +
            updatedSettings[field.key] +
            field.suffix,
        }));

      let updatedHistory = history;

      if (changes.length > 0) {
        const record = {
          id: `${Date.now()}`,
          date: new Date().toISOString(),
          changes,
        };

        updatedHistory = [record, ...history].slice(0, 30);

        localStorage.setItem(
          HISTORY_KEY,
          JSON.stringify(updatedHistory)
        );

        setHistory(updatedHistory);
      }

      setSettings(updatedSettings);
      setSaveMessage("Settings saved successfully.");

      alert("FoodHub settings saved successfully!");
    } catch {
      alert(
        "Unable to save settings. Please check your browser storage."
      );
    }
  }

  function renderSettings() {
    switch (activeTab) {
      case "Platform Information":
        return (
          <div className="settings-form">
            <div className="settings-section-heading">
              <h3>Platform Information</h3>
              <p>Manage FoodHub's basic platform information.</p>
            </div>

            <div className="settings-fields">
              <div className="settings-field">
                <label>Platform Name</label>
                <input
                  value={settings.platformName}
                  onChange={(e) =>
                    updateSetting("platformName", e.target.value)
                  }
                />
              </div>

              <div className="settings-field">
                <label>Support Email</label>
                <input
                  type="email"
                  value={settings.platformEmail}
                  onChange={(e) =>
                    updateSetting("platformEmail", e.target.value)
                  }
                />
              </div>

              <div className="settings-field">
                <label>Contact Number</label>
                <input
                  value={settings.platformPhone}
                  onChange={(e) =>
                    updateSetting("platformPhone", e.target.value)
                  }
                  placeholder="Enter platform contact number"
                />
              </div>

              <div className="settings-field">
                <label>Platform Description</label>
                <input
                  value={settings.platformDescription}
                  onChange={(e) =>
                    updateSetting("platformDescription", e.target.value)
                  }
                />
              </div>
            </div>
          </div>
        );

      case "Administrator Account":
        return (
          <div className="settings-form">
            <div className="settings-section-heading">
              <h3>Administrator Account</h3>
              <p>Manage the platform administrator's display details.</p>
            </div>

            <div className="settings-fields">
              <div className="settings-field">
                <label>Administrator Name</label>
                <input
                  value={settings.adminName}
                  onChange={(e) =>
                    updateSetting("adminName", e.target.value)
                  }
                />
              </div>

              <div className="settings-field">
                <label>Administrator Email</label>
                <input
                  type="email"
                  value={settings.adminEmail}
                  onChange={(e) =>
                    updateSetting("adminEmail", e.target.value)
                  }
                  placeholder="Enter administrator email"
                />
              </div>
            </div>

            <div className="settings-notice">
              <ShieldCheck size={20} />
              <div>
                <strong>Account Security</strong>
                <p>
                  Login authentication and password management will be
                  connected when we implement the backend.
                </p>
              </div>
            </div>
          </div>
        );

      case "GCash Payment Settings":
        return (
          <div className="settings-form">
            <div className="settings-section-heading">
              <h3>GCash Payment Settings</h3>
              <p>
                Configure the GCash account used for FoodHub subscription
                collections.
              </p>
            </div>

            <div className="settings-notice">
              <Wallet size={20} />
              <div>
                <strong>Manual Payment Verification</strong>
                <p>
                  Merchants submit their payment reference and receipt.
                  Administrators must independently verify the actual
                  GCash transaction before approving payment.
                </p>
              </div>
            </div>

            <div className="settings-fields">
              <div className="settings-field">
                <label>GCash Account Name</label>
                <input
                  value={settings.gcashName}
                  onChange={(e) =>
                    updateSetting("gcashName", e.target.value)
                  }
                  placeholder="Enter GCash account name"
                />
              </div>

              <div className="settings-field">
                <label>GCash Mobile Number</label>
                <input
                  value={settings.gcashNumber}
                  onChange={(e) =>
                    updateSetting("gcashNumber", e.target.value)
                  }
                  placeholder="Enter GCash mobile number"
                />
              </div>

              <div className="settings-field full-width">
                <label>Payment Instructions</label>
                <textarea
                  rows="4"
                  value={settings.gcashInstructions}
                  onChange={(e) =>
                    updateSetting("gcashInstructions", e.target.value)
                  }
                />
              </div>
            </div>
          </div>
        );

      case "Subscription & Billing":
        return (
          <div className="settings-form">
            <div className="settings-section-heading">
              <h3>Subscription & Billing</h3>
              <p>
                Manage FoodHub subscription prices, transaction fees,
                and delivery-fee distribution.
              </p>
            </div>

            <div className="settings-notice">
              <ShieldCheck size={20} />
              <div>
                <strong>Platform Pricing Controls</strong>
                <p>
                  These are FoodHub platform pricing settings.
                  Merchants cannot change these rates from their portals.
                </p>
              </div>
            </div>

            <h3 style={{ margin: "25px 0 16px", color: "#344054" }}>
              Subscription & Transaction Fees
            </h3>

            <div className="settings-fields">
              <div className="settings-field">
                <label>Monthly Subscription (₱)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={settings.monthlySubscription}
                  onChange={(e) =>
                    updateSetting("monthlySubscription", e.target.value)
                  }
                />
              </div>

              <div className="settings-field">
                <label>Food Transaction Fee (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={settings.transactionFee}
                  onChange={(e) =>
                    updateSetting("transactionFee", e.target.value)
                  }
                />
              </div>

              <div className="settings-field">
                <label>Grace Period (Days)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={settings.gracePeriod}
                  onChange={(e) =>
                    updateSetting("gracePeriod", e.target.value)
                  }
                />
              </div>
            </div>

            <div className="settings-notice">
              <CreditCard size={20} />
              <div>
                <strong>Food Transaction Fee Policy</strong>
                <p>
                  The transaction fee applies only to merchant-confirmed
                  completed food orders. Cancelled and rejected orders,
                  delivery charges, and tips are excluded.
                </p>
              </div>
            </div>

            <h3 style={{ margin: "30px 0 8px", color: "#344054" }}>
              Delivery Fee Distribution
            </h3>

            <p style={{ color: "#858d9d", fontSize: "13px", marginBottom: "20px" }}>
              Configure how the delivery charge is divided between the
              assigned rider and FoodHub.
            </p>

            <div className="settings-fields">
              <div className="settings-field">
                <label>
                  <Truck
                    size={15}
                    style={{ verticalAlign: "middle", marginRight: 6 }}
                  />
                  Rider Delivery Share (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={settings.riderDeliveryShare}
                  onChange={(e) =>
                    updateSetting("riderDeliveryShare", e.target.value)
                  }
                />
              </div>

              <div className="settings-field">
                <label>
                  <Percent
                    size={15}
                    style={{ verticalAlign: "middle", marginRight: 6 }}
                  />
                  FoodHub Delivery Share (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={settings.foodhubDeliveryShare}
                  onChange={(e) =>
                    updateSetting("foodhubDeliveryShare", e.target.value)
                  }
                />
              </div>
            </div>

            <div
              style={{
                marginTop: 20,
                padding: 16,
                background: "#f5f8fc",
                border: "1px solid #e1e9f5",
                borderRadius: 9,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  marginBottom: 10,
                }}
              >
                <strong style={{ color: "#344054", fontSize: 13 }}>
                  Total Distribution
                </strong>
                <strong style={{ color: "#2563eb", fontSize: 14 }}>
                  {(
                    (Number(settings.riderDeliveryShare) || 0) +
                    (Number(settings.foodhubDeliveryShare) || 0)
                  ).toFixed(2)}%
                </strong>
              </div>

              <div
                style={{
                  height: 10,
                  background: "#e5e7eb",
                  borderRadius: 10,
                  overflow: "hidden",
                  display: "flex",
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, Math.max(0, Number(settings.riderDeliveryShare) || 0))}%`,
                    background: "#2563eb",
                    transition: "width 0.2s",
                  }}
                />
                <div
                  style={{
                    width: `${Math.min(100, Math.max(0, Number(settings.foodhubDeliveryShare) || 0))}%`,
                    background: "#16a34a",
                    transition: "width 0.2s",
                  }}
                />
              </div>

              <p style={{ fontSize: 12, color: "#667085", marginTop: 12 }}>
                Rider: {settings.riderDeliveryShare}% &nbsp; | &nbsp;
                FoodHub: {settings.foodhubDeliveryShare}%
              </p>
            </div>

            <div className="settings-notice">
              <ShieldCheck size={20} />
              <div>
                <strong>Delivery Fee Rules</strong>
                <p>
                  The rider receives the configured rider share and FoodHub
                  receives its configured share of successful deliveries.
                  The restaurant does not receive a portion of this split.
                  These values are configuration settings only until the
                  backend ledger is connected.
                </p>
              </div>
            </div>

            <h3 style={{ margin: "30px 0 15px", color: "#344054" }}>
              Pricing Change History
            </h3>

            {history.length === 0 ? (
              <p style={{ color: "#8992a0", fontSize: 13 }}>
                No saved pricing changes yet. Your first pricing update
                will appear here.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {history.map((record) => (
                  <div
                    key={record.id}
                    style={{
                      border: "1px solid #e8ebf1",
                      borderRadius: 9,
                      padding: 15,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 12,
                        color: "#667085",
                        fontSize: 12,
                      }}
                    >
                      <History size={15} />
                      {new Date(record.date).toLocaleString()}
                    </div>

                    {record.changes.map((change, index) => (
                      <div
                        key={index}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: 8,
                          padding: "7px 0",
                          borderTop: index ? "1px solid #f0f1f4" : "none",
                          fontSize: 12,
                        }}
                      >
                        <strong style={{ color: "#344054" }}>
                          {change.setting}
                        </strong>
                        <span style={{ color: "#667085" }}>
                          {change.oldValue} → {change.newValue}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case "Platform Preferences":
        return (
          <div className="settings-form">
            <div className="settings-section-heading">
              <h3>Platform Preferences</h3>
              <p>Manage general platform operating preferences.</p>
            </div>

            <div className="settings-toggle-list">
              <div className="settings-toggle">
                <div>
                  <strong>Maintenance Mode</strong>
                  <p>Temporarily restrict public platform access.</p>
                </div>

                <label className="settings-switch">
                  <input
                    type="checkbox"
                    checked={settings.maintenanceMode}
                    onChange={(e) =>
                      updateSetting("maintenanceMode", e.target.checked)
                    }
                  />
                  <span className="settings-slider" />
                </label>
              </div>

              <div className="settings-toggle">
                <div>
                  <strong>New Merchant Registrations</strong>
                  <p>Allow new restaurants to register on FoodHub.</p>
                </div>

                <label className="settings-switch">
                  <input
                    type="checkbox"
                    checked={settings.allowNewRegistrations}
                    onChange={(e) =>
                      updateSetting(
                        "allowNewRegistrations",
                        e.target.checked
                      )
                    }
                  />
                  <span className="settings-slider" />
                </label>
              </div>

              <div className="settings-toggle">
                <div>
                  <strong>Email Notifications</strong>
                  <p>Enable platform notification preferences.</p>
                </div>

                <label className="settings-switch">
                  <input
                    type="checkbox"
                    checked={settings.emailNotifications}
                    onChange={(e) =>
                      updateSetting(
                        "emailNotifications",
                        e.target.checked
                      )
                    }
                  />
                  <span className="settings-slider" />
                </label>
              </div>
            </div>

            <div className="settings-notice">
              <ShieldCheck size={20} />
              <div>
                <strong>Important</strong>
                <p>
                  These switches are demonstration controls only. They
                  will not change actual platform access until connected
                  to the backend.
                </p>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  }

  return (
    <div className="dashboard-content settings-page">
      <div className="settings-intro">
        <div>
          <h2>System Settings</h2>
          <p>
            Configure your FoodHub platform, payments, subscriptions,
            and preferences.
          </p>
        </div>
      </div>

      <div className="settings-layout">
        <aside className="settings-sidebar">
          <h3>SETTINGS MENU</h3>

          {tabs.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.name}
                className={`settings-tab ${
                  activeTab === tab.name ? "active" : ""
                }`}
                onClick={() => setActiveTab(tab.name)}
              >
                <Icon size={18} />
                <span>{tab.name}</span>
              </button>
            );
          })}
        </aside>

        <section className="settings-panel">
          {renderSettings()}

          <div className="settings-actions">
            <button className="settings-save-button" onClick={handleSave}>
              <Save size={17} />
              Save Changes
            </button>
          </div>
        </section>
      </div>

      {saveMessage && (
        <p
          style={{
            color: "#18864b",
            fontSize: 12,
            marginTop: 12,
            textAlign: "right",
          }}
        >
          {saveMessage}
        </p>
      )}

      <p className="settings-demo-note">
        Local demo: settings and pricing history are saved in this browser.
        Secure database and administrator authorization will be added later.
      </p>
    </div>
  );
}

export default SystemSettings;
