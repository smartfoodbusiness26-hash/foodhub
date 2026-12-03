
import React, { useEffect, useState } from "react";
import {
  Save,
  RefreshCw,
  DollarSign,
  Percent,
  Truck,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

const SETTINGS_KEY = "foodhub_platform_settings";

const DEFAULT_SETTINGS = {
  monthlySubscription: "199",
  transactionFee: "1",
  gracePeriod: "5",
  riderDeliveryShare: "80",
  foodhubDeliveryShare: "20",
};

function readSettings() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(SETTINGS_KEY) || "{}"
    );

    return {
      ...DEFAULT_SETTINGS,
      ...saved,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function PlatformPricing() {
  const [settings, setSettings] = useState(readSettings);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");

  useEffect(() => {
    setSettings(readSettings());
  }, []);

  const updateField = (field, value) => {
    setSettings((previous) => ({
      ...previous,
      [field]: value,
    }));

    setMessage("");
  };

  const saveSettings = () => {
    const monthly = Number(settings.monthlySubscription);
    const transaction = Number(settings.transactionFee);
    const grace = Number(settings.gracePeriod);
    const rider = Number(settings.riderDeliveryShare);
    const foodhub = Number(settings.foodhubDeliveryShare);

    if (
      !Number.isFinite(monthly) ||
      monthly < 0 ||
      !Number.isFinite(transaction) ||
      transaction < 0 ||
      transaction > 100 ||
      !Number.isInteger(grace) ||
      grace < 0 ||
      !Number.isFinite(rider) ||
      !Number.isFinite(foodhub) ||
      rider < 0 ||
      foodhub < 0
    ) {
      setMessageType("error");
      setMessage("Please enter valid pricing values.");
      return;
    }

    if (rider + foodhub !== 100) {
      setMessageType("error");
      setMessage(
        "Rider and FoodHub delivery shares must total exactly 100%."
      );
      return;
    }

    try {
      const existing = readSettings();

      const updated = {
        ...existing,
        monthlySubscription: String(monthly),
        transactionFee: String(transaction),
        gracePeriod: String(grace),
        riderDeliveryShare: String(rider),
        foodhubDeliveryShare: String(foodhub),
      };

      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify(updated)
      );

      setSettings(updated);
      setMessageType("success");
      setMessage("Platform pricing settings saved successfully.");
    } catch {
      setMessageType("error");
      setMessage("Unable to save settings. Please try again.");
    }
  };

  const resetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    setMessage("");
  };

  const inputStyle = {
    width: "100%",
    padding: "12px 14px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "15px",
    boxSizing: "border-box",
    outline: "none",
  };

  const cardStyle = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "22px",
    marginBottom: "20px",
  };

  const labelStyle = {
    display: "block",
    fontWeight: 600,
    marginBottom: "8px",
    color: "#374151",
  };

  const fieldStyle = {
    marginBottom: "20px",
  };

  const money = (value) =>
    Number(value || 0).toLocaleString("en-PH", {
      style: "currency",
      currency: "PHP",
      minimumFractionDigits: 2,
    });

  return (
    <div
      style={{
        padding: "24px",
        maxWidth: "1000px",
        margin: "0 auto",
        color: "#111827",
      }}
    >
      <div style={{ marginBottom: "28px" }}>
        <h1 style={{ fontSize: "26px", fontWeight: 700, margin: 0 }}>
          Platform Pricing Management
        </h1>
        <p style={{ color: "#6b7280", marginTop: "8px" }}>
          Manage FoodHub subscription fees, transaction fees,
          and delivery revenue sharing.
        </p>
      </div>

      <div style={cardStyle}>
        <h2 style={{ fontSize: "18px", marginTop: 0 }}>
          <DollarSign
            size={19}
            style={{ verticalAlign: "middle", marginRight: "8px" }}
          />
          Subscription & Transaction Fees
        </h2>

        <div style={fieldStyle}>
          <label style={labelStyle}>
            Monthly Subscription Fee (₱)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            style={inputStyle}
            value={settings.monthlySubscription}
            onChange={(e) =>
              updateField("monthlySubscription", e.target.value)
            }
          />
          <small style={{ color: "#6b7280" }}>
            Current default: ₱199 per month
          </small>
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>
            Completed Food Order Transaction Fee (%)
          </label>
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            style={inputStyle}
            value={settings.transactionFee}
            onChange={(e) =>
              updateField("transactionFee", e.target.value)
            }
          />
          <small style={{ color: "#6b7280" }}>
            Applied only to eligible merchant-confirmed completed
            food orders.
          </small>
        </div>

        <div style={{ ...fieldStyle, marginBottom: 0 }}>
          <label style={labelStyle}>
            Subscription Grace Period (Days)
          </label>
          <input
            type="number"
            min="0"
            step="1"
            style={inputStyle}
            value={settings.gracePeriod}
            onChange={(e) =>
              updateField("gracePeriod", e.target.value)
            }
          />
        </div>
      </div>

      <div style={cardStyle}>
        <h2 style={{ fontSize: "18px", marginTop: 0 }}>
          <Truck
            size={19}
            style={{ verticalAlign: "middle", marginRight: "8px" }}
          />
          Delivery Fee Sharing
        </h2>

        <p style={{ color: "#6b7280", fontSize: "14px" }}>
          Configure how successful delivery charges are shared
          between the assigned rider and FoodHub.
        </p>

        <div style={fieldStyle}>
          <label style={labelStyle}>
            Rider Share (%)
          </label>
          <input
            type="number"
            min="0"
            max="100"
            style={inputStyle}
            value={settings.riderDeliveryShare}
            onChange={(e) =>
              updateField("riderDeliveryShare", e.target.value)
            }
          />
        </div>

        <div style={{ ...fieldStyle, marginBottom: 0 }}>
          <label style={labelStyle}>
            FoodHub Share (%)
          </label>
          <input
            type="number"
            min="0"
            max="100"
            style={inputStyle}
            value={settings.foodhubDeliveryShare}
            onChange={(e) =>
              updateField("foodhubDeliveryShare", e.target.value)
            }
          />
        </div>

        <div
          style={{
            marginTop: "20px",
            padding: "16px",
            background: "#f9fafb",
            borderRadius: "8px",
          }}
        >
          <strong>Example: ₱100 delivery charge</strong>
          <div style={{ marginTop: "10px", fontSize: "14px" }}>
            Rider receives:{" "}
            <strong>
              {money(
                (100 * Number(settings.riderDeliveryShare || 0)) / 100
              )}
            </strong>
          </div>
          <div style={{ marginTop: "6px", fontSize: "14px" }}>
            FoodHub receives:{" "}
            <strong>
              {money(
                (100 * Number(settings.foodhubDeliveryShare || 0)) / 100
              )}
            </strong>
          </div>
          <div style={{ marginTop: "8px", color: "#6b7280", fontSize: "12px" }}>
            Calculated for successful deliveries only.
          </div>
        </div>
      </div>

      {message && (
        <div
          style={{
            padding: "13px 16px",
            borderRadius: "8px",
            marginBottom: "20px",
            background:
              messageType === "success" ? "#ecfdf5" : "#fef2f2",
            color:
              messageType === "success" ? "#047857" : "#b91c1c",
            display: "flex",
            alignItems: "center",
            gap: "9px",
          }}
        >
          {messageType === "success" ? (
            <CheckCircle size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
          {message}
        </div>
      )}

      <div
        style={{
          display: "flex",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "30px",
        }}
      >
        <button
          onClick={saveSettings}
          style={{
            background: "#16a34a",
            color: "#fff",
            border: "none",
            padding: "12px 22px",
            borderRadius: "8px",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Save size={17} />
          Save Pricing Settings
        </button>

        <button
          onClick={resetSettings}
          style={{
            background: "#fff",
            color: "#374151",
            border: "1px solid #d1d5db",
            padding: "12px 22px",
            borderRadius: "8px",
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <RefreshCw size={17} />
          Reset Form
        </button>
      </div>
    </div>
  );
}
