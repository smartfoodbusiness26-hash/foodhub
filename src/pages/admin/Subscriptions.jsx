
import { useCallback, useState, useEffect } from "react";
import {
  Search,
  CreditCard,
  CheckCircle,
  Clock,
  AlertTriangle,
  Eye,
  Filter,
  Store,
} from "lucide-react";
import "./Subscriptions.css";

const SETTINGS_KEY = "foodhub_platform_settings";
const SUBSCRIPTIONS_KEY = "foodhub_merchant_subscriptions";
const STORE_SETTINGS_KEY = "foodhub_merchant_store_settings";
const PAYMENTS_KEY = "foodhub_payment_submissions";

const defaultSettings = {
  monthlySubscription: "199",
  transactionFee: "1",
  gracePeriod: "5",
};

const defaultStoreSettings = {
  name: "My Restaurant",
  email: "",
};

function formatCurrency(amount) {
  const value = Number(amount) || 0;

  return `₱${value.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "Not available";

  let date;

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    date = new Date(year, month - 1, day);
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function normalizeStatus(status) {
  if (!status) return "Unknown";

  const normalized = String(status).toLowerCase().trim();

  const statuses = {
    active: "Active",
    pending: "Pending",
    "past due": "Past Due",
    past_due: "Past Due",
    suspended: "Suspended",
    cancelled: "Cancelled",
    canceled: "Cancelled",
    expired: "Expired",
  };

  return statuses[normalized] || status;
}

function loadPaymentRecords() {
  try {
    const saved = localStorage.getItem(PAYMENTS_KEY);

    if (!saved) return [];

    const parsed = JSON.parse(saved);

    if (Array.isArray(parsed)) return parsed;

    if (parsed && typeof parsed === "object") {
      return Object.values(parsed);
    }

    return [];
  } catch (error) {
    console.error("Unable to load payment submissions:", error);
    return [];
  }
}

function DemoSubscriptions() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");

  const [settings, setSettings] = useState(defaultSettings);
  const [storeSettings, setStoreSettings] = useState(defaultStoreSettings);
  const [merchantSubscriptions, setMerchantSubscriptions] = useState([]);
  const [paymentRecords, setPaymentRecords] = useState([]);

  function loadSettings() {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);

      setSettings(saved
        ? { ...defaultSettings, ...JSON.parse(saved) }
        : defaultSettings
      );
    } catch (error) {
      console.error("Unable to load subscription pricing:", error);
    }
  }

  function loadStoreSettings() {
    try {
      const saved = localStorage.getItem(STORE_SETTINGS_KEY);

      setStoreSettings(saved
        ? { ...defaultStoreSettings, ...JSON.parse(saved) }
        : defaultStoreSettings
      );
    } catch (error) {
      console.error("Unable to load merchant store settings:", error);
      setStoreSettings(defaultStoreSettings);
    }
  }

  function loadSubscriptions() {
    try {
      const saved = localStorage.getItem(SUBSCRIPTIONS_KEY);

      if (!saved) {
        setMerchantSubscriptions([]);
        return;
      }

      const parsed = JSON.parse(saved);

      let records = [];

      if (Array.isArray(parsed)) {
        records = parsed.map((subscription) => ({
          ...subscription,
          merchantEmail:
            subscription.merchantEmail ||
            subscription.email ||
            "",
        }));
      } else if (parsed && typeof parsed === "object") {
        records = Object.entries(parsed).map(([email, subscription]) => ({
          ...subscription,
          merchantEmail:
            subscription.merchantEmail ||
            subscription.email ||
            email,
        }));
      }

      setMerchantSubscriptions(
        records.filter((subscription) => subscription.merchantEmail)
      );
    } catch (error) {
      console.error("Unable to load merchant subscriptions:", error);
      setMerchantSubscriptions([]);
    }
  }

  function loadPayments() {
    setPaymentRecords(loadPaymentRecords());
  }

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      loadSettings();
      loadStoreSettings();
      loadSubscriptions();
      loadPayments();
    }, 0);

    function handleStorageChange(event) {
      if (event.key === SETTINGS_KEY || event.key === null) loadSettings();
      if (event.key === STORE_SETTINGS_KEY || event.key === null) loadStoreSettings();
      if (event.key === SUBSCRIPTIONS_KEY || event.key === null) loadSubscriptions();
      if (event.key === PAYMENTS_KEY || event.key === null) loadPayments();
    }

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.clearTimeout(initialLoad);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const monthlyPrice =
    Number(settings.monthlySubscription) || 0;

  const transactionRate =
    Number(settings.transactionFee) || 0;

  const gracePeriod =
    Number(settings.gracePeriod) || 0;

  const subscriptions = merchantSubscriptions.map((subscription, index) => {
    const email = String(
      subscription.merchantEmail || ""
    ).toLowerCase();

    const restaurant =
      subscription.restaurantName ||
      subscription.restaurant ||
      subscription.storeName ||
      subscription.businessName ||
      storeSettings.name ||
      "Restaurant";

    const owner =
      subscription.ownerName ||
      subscription.owner ||
      subscription.merchantName ||
      email;

    const plan =
      subscription.planName ||
      subscription.plan ||
      "FoodHub Hybrid";

    const baseFee =
      subscription.monthlySubscription ??
      subscription.monthlyPrice ??
      subscription.baseFee ??
      monthlyPrice;

    const transactionFee =
      subscription.transactionFee ??
      subscription.transactionRate ??
      transactionRate;

    const billingDate =
      subscription.expiryDate ||
      subscription.nextBillingDate ||
      subscription.billingDate ||
      "";

    const matchingPayments = paymentRecords.filter((payment) => {
      const paymentEmail = String(
        payment.merchantEmail || payment.email || ""
      ).toLowerCase();

      return paymentEmail === email;
    });

    const latestPayment = matchingPayments
      .slice()
      .sort((a, b) => {
        const dateA = new Date(
          a.createdAt || a.submittedAt || a.date || 0
        ).getTime();

        const dateB = new Date(
          b.createdAt || b.submittedAt || b.date || 0
        ).getTime();

        return dateB - dateA;
      })[0];

    const invoiceNumber =
      subscription.lastInvoiceNumber ||
      latestPayment?.invoiceNumber ||
      "Not available";

    return {
      ...subscription,
      id:
        subscription.id ||
        `SUB-${email.replace(/[^a-z0-9]/g, "-") || index}`,
      merchantEmail: email,
      restaurant,
      owner,
      plan,
      baseFee: formatCurrency(baseFee),
      transactionFee: `${transactionFee}%`,
      billingDate: formatDate(billingDate),
      status: normalizeStatus(subscription.status),
      invoiceNumber,
    };
  });

  const filters = [
    "All",
    "Active",
    "Pending",
    "Past Due",
    "Suspended",
  ];

  const filteredSubscriptions = subscriptions.filter((subscription) => {
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      subscription.restaurant.toLowerCase().includes(search) ||
      subscription.owner.toLowerCase().includes(search) ||
      subscription.id.toLowerCase().includes(search) ||
      subscription.merchantEmail.includes(search);

    const matchesFilter =
      activeFilter === "All" ||
      subscription.status === activeFilter;

    return matchesSearch && matchesFilter;
  });

  const counts = {
    total: subscriptions.length,
    active: subscriptions.filter(
      (subscription) => subscription.status === "Active"
    ).length,
    pending: subscriptions.filter(
      (subscription) => subscription.status === "Pending"
    ).length,
    overdue: subscriptions.filter((subscription) =>
      ["Past Due", "Suspended"].includes(subscription.status)
    ).length,
  };

  function handleView(subscription) {
    alert(
      `Subscription Details\n\n` +
        `Restaurant: ${subscription.restaurant}\n` +
        `Owner / Merchant: ${subscription.owner}\n` +
        `Email: ${subscription.merchantEmail}\n` +
        `Subscription ID: ${subscription.id}\n` +
        `Plan: ${subscription.plan}\n` +
        `Monthly Subscription: ${subscription.baseFee}\n` +
        `Transaction Fee: ${subscription.transactionFee}\n` +
        `Grace Period: ${gracePeriod} days\n` +
        `Invoice: ${subscription.invoiceNumber}\n` +
        `Next Billing: ${subscription.billingDate}\n` +
        `Status: ${subscription.status}\n\n` +
        `Subscription data is read from this browser's saved merchant subscription records and payment submissions.`
    );
  }

  return (
    <div className="subscriptions-page">
      <div className="subscriptions-heading">
        <div>
          <h1>Subscriptions & Billing</h1>
          <p>Manage restaurant subscriptions and billing status.</p>
        </div>

        <div className="billing-plan-label">
          <CreditCard size={17} />
          <span>Hybrid Pricing Model</span>
        </div>
      </div>

      <div className="subscription-stats">
        <div className="subscription-stat-card">
          <div className="subscription-stat-icon blue">
            <Store size={21} />
          </div>
          <div>
            <span>Total Subscriptions</span>
            <h2>{counts.total}</h2>
          </div>
        </div>

        <div className="subscription-stat-card">
          <div className="subscription-stat-icon green">
            <CheckCircle size={21} />
          </div>
          <div>
            <span>Active</span>
            <h2>{counts.active}</h2>
          </div>
        </div>

        <div className="subscription-stat-card">
          <div className="subscription-stat-icon orange">
            <Clock size={21} />
          </div>
          <div>
            <span>Pending</span>
            <h2>{counts.pending}</h2>
          </div>
        </div>

        <div className="subscription-stat-card">
          <div className="subscription-stat-icon red">
            <AlertTriangle size={21} />
          </div>
          <div>
            <span>Past Due / Suspended</span>
            <h2>{counts.overdue}</h2>
          </div>
        </div>
      </div>

      <div className="subscription-pricing-card">
        <div>
          <span className="pricing-label">CURRENT PLATFORM PRICING</span>
          <h2>
            ₱{monthlyPrice.toLocaleString("en-PH")}
            <small> / month</small>
          </h2>
          <p>Base subscription fee</p>
        </div>

        <div className="pricing-divider" />

        <div>
          <span className="pricing-label">TRANSACTION FEE</span>
          <h2>{transactionRate}%</h2>
          <p>Merchant-confirmed completed orders only</p>
        </div>

        <div className="pricing-note">
          <CheckCircle size={18} />
          <span>Cancelled and rejected orders are excluded.</span>
        </div>
      </div>

      <div className="subscription-pricing-card">
        <div>
          <span className="pricing-label">MERCHANT GRACE PERIOD</span>
          <h2>{gracePeriod} Days</h2>
          <p>Configured administrator payment grace period</p>
        </div>
      </div>

      <section className="subscriptions-table-panel">
        <div className="subscriptions-table-heading">
          <div>
            <h3>Restaurant Subscriptions</h3>
            <p>View and monitor merchant subscription accounts.</p>
          </div>
        </div>

        <div className="subscriptions-toolbar">
          <div className="subscription-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search restaurant, owner or ID..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>

          <div className="subscription-filter-label">
            <Filter size={16} />
            <span>Filter:</span>
          </div>

          <div className="subscription-filters">
            {filters.map((filter) => (
              <button
                key={filter}
                className={activeFilter === filter ? "selected" : ""}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        <div className="subscriptions-table-wrapper">
          <table className="subscriptions-table">
            <thead>
              <tr>
                <th>SUBSCRIPTION ID</th>
                <th>RESTAURANT</th>
                <th>PLAN</th>
                <th>BASE FEE</th>
                <th>TRANSACTION FEE</th>
                <th>NEXT BILLING</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {filteredSubscriptions.length > 0 ? (
                filteredSubscriptions.map((subscription) => (
                  <tr key={subscription.id}>
                    <td className="subscription-id">
                      {subscription.id}
                    </td>

                    <td>
                      <div className="subscription-restaurant">
                        <strong>{subscription.restaurant}</strong>
                        <span>{subscription.owner}</span>
                      </div>
                    </td>

                    <td>{subscription.plan}</td>
                    <td>{subscription.baseFee}</td>
                    <td>{subscription.transactionFee}</td>
                    <td>{subscription.billingDate}</td>

                    <td>
                      <span
                        className={`subscription-status ${subscription.status
                          .toLowerCase()
                          .replace(/\s+/g, "-")}`}
                      >
                        {subscription.status}
                      </span>
                    </td>

                    <td>
                      <button
                        className="subscription-view-button"
                        onClick={() => handleView(subscription)}
                        title="View subscription"
                      >
                        <Eye size={16} />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="subscription-empty">
                    {subscriptions.length === 0
                      ? "No merchant subscription records found."
                      : "No subscriptions match your search or filter."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="subscriptions-table-footer">
          Showing {filteredSubscriptions.length} of{" "}
          {subscriptions.length} subscriptions
        </div>
      </section>

      <div className="rules-notice">
        Restaurant names are read from the merchant's saved Store
        Settings. Subscription records and store settings are still
        stored in this browser's local storage. Shared database
        synchronization, actual payment processing, and automatic
        account suspension are not yet connected.
      </div>
    </div>
  );
}

function LiveSubscriptions() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [working, setWorking] = useState("");
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [adjustmentWorking, setAdjustmentWorking] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [subscriptionsResponse, invoicesResponse] = await Promise.all([
        fetch("/api/admin/subscriptions", { credentials: "same-origin" }),
        fetch("/api/admin/billing/invoices", { credentials: "same-origin" }),
      ]);
      const [subscriptionsResult, invoicesResult] = await Promise.all([
        subscriptionsResponse.json(), invoicesResponse.json(),
      ]);
      if (!subscriptionsResponse.ok) throw new Error(subscriptionsResult.error || "Subscriptions could not be loaded.");
      if (!invoicesResponse.ok) throw new Error(invoicesResult.error || "Invoices could not be loaded.");
      setSubscriptions(subscriptionsResult.subscriptions || []);
      setInvoices(invoicesResult.invoices || []);
      setError("");
    } catch (cause) {
      setError(cause.message || "Subscriptions could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  async function activate(tenantId, name) {
    if (!window.confirm(`Start FoodHub billing for ${name}? The first monthly invoice will be generated immediately.`)) return;
    setWorking(tenantId);
    setError("");
    try {
      const response = await fetch(`/api/admin/subscriptions/${tenantId}/activate`, {
        method: "POST", credentials: "same-origin",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Subscription could not be activated.");
      await refresh();
    } catch (cause) {
      setError(cause.message || "Subscription could not be activated.");
    } finally {
      setWorking("");
    }
  }

  async function submitAdjustment(event) {
    event.preventDefault();
    if (!selectedInvoice) return;
    if (!/^-?\d+(\.\d{1,2})?$/.test(adjustmentAmount.trim())) {
      setError("Enter a non-zero amount with no more than two decimal places.");
      return;
    }
    const amountMinor = Math.round(Number(adjustmentAmount) * 100);
    if (!Number.isSafeInteger(amountMinor) || amountMinor === 0 || Math.abs(amountMinor) > 10000000) {
      setError("Enter a non-zero adjustment up to ₱100,000.");
      return;
    }
    setAdjustmentWorking(true);
    setError("");
    try {
      const response = await fetch("/api/admin/billing/invoices/" + encodeURIComponent(selectedInvoice.id) + "/adjustments", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amountMinor, reason: adjustmentReason }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Invoice adjustment could not be saved.");
      setSelectedInvoice(null);
      setAdjustmentAmount("");
      setAdjustmentReason("");
      await refresh();
    } catch (cause) {
      setError(cause.message || "Invoice adjustment could not be saved.");
    } finally {
      setAdjustmentWorking(false);
    }
  }

  return (
    <div className="subscriptions-page">
      <div className="subscriptions-heading"><div><h1>Subscriptions</h1><p>Activate restaurant billing and review current subscription status.</p></div></div>
      {error && <p className="subscriptions-live-error" role="alert">{error}</p>}
      <section className="subscriptions-table-panel">
        <div className="subscriptions-table-heading"><div><h2>Restaurants</h2><p>Monthly plan invoices are generated on the activation anniversary.</p></div></div>
        <div className="subscriptions-table-wrapper"><table className="subscriptions-table">
          <thead><tr><th>Restaurant</th><th>Store</th><th>Plan</th><th>Status</th><th>Anniversary</th><th>Unpaid invoices</th><th>Action</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan="7">Loading subscriptions…</td></tr> : subscriptions.map((subscription) => (
              <tr key={subscription.tenant_id}>
                <td>{subscription.restaurant}</td>
                <td>{subscription.slug}</td>
                <td>{subscription.plan_name || "Not active"}{subscription.monthly_price_minor != null && ` · ${formatCurrency(subscription.monthly_price_minor / 100)}`}</td>
                <td><span className={`subscription-status ${subscription.subscription_status || subscription.tenant_status}`}>{subscription.subscription_status || "Not activated"}</span></td>
                <td>{subscription.anchor_day ? `Day ${subscription.anchor_day}` : "—"}</td>
                <td>{subscription.unpaid_invoice_count || 0}</td>
                <td>{subscription.subscription_status === "active" ? "Active" : (
                  <button className="subscription-view-button" disabled={working === subscription.tenant_id || subscription.tenant_status !== "active"} onClick={() => activate(subscription.tenant_id, subscription.restaurant)}>
                    {working === subscription.tenant_id ? "Starting…" : subscription.subscription_status ? "Reactivate" : "Activate"}
                  </button>
                )}</td>
              </tr>
            ))}
            {!loading && subscriptions.length === 0 && <tr><td colSpan="7">No restaurant records found.</td></tr>}
          </tbody>
        </table></div>
      </section>
      <section className="subscriptions-table-panel billing-invoices-panel">
        <div className="subscriptions-table-heading"><div><h2>Invoices</h2><p>Only unpaid invoices without a payment awaiting review can be adjusted. Every adjustment is recorded in the billing audit log.</p></div></div>
        {selectedInvoice && <form className="billing-adjustment-form" onSubmit={submitAdjustment}>
          <div><strong>{selectedInvoice.invoice_number} · {selectedInvoice.restaurant}</strong><p>Current total: {formatCurrency(selectedInvoice.total_minor / 100)}</p></div>
          <label>Adjustment amount (PHP)
            <input required inputMode="decimal" type="number" step="0.01" min="-100000" max="100000" value={adjustmentAmount} onChange={(event) => setAdjustmentAmount(event.target.value)} placeholder="-500.00" />
          </label>
          <label>Reason
            <input required minLength="3" maxLength="500" value={adjustmentReason} onChange={(event) => setAdjustmentReason(event.target.value)} placeholder="Explain the billing correction" />
          </label>
          <p className="billing-adjustment-help">Use a positive amount to add a charge or a negative amount to credit the invoice.</p>
          <div className="billing-adjustment-actions">
            <button type="button" className="subscription-view-button" onClick={() => setSelectedInvoice(null)}>Cancel</button>
            <button type="submit" className="subscription-view-button" disabled={adjustmentWorking}>{adjustmentWorking ? "Saving…" : "Apply adjustment"}</button>
          </div>
        </form>}
        <div className="subscriptions-table-wrapper"><table className="subscriptions-table">
          <thead><tr><th>Invoice</th><th>Restaurant</th><th>Billing period</th><th>Due</th><th>Total</th><th>Adjustments</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan="8">Loading invoices…</td></tr> : invoices.map((invoice) => {
              const adjustable = ["unpaid", "overdue"].includes(invoice.status) && !invoice.has_pending_payment;
              return <tr key={invoice.id}>
                <td>{invoice.invoice_number}</td>
                <td>{invoice.restaurant}</td>
                <td>{invoice.billing_period_start} – {invoice.billing_period_end}</td>
                <td>{invoice.due_at ? new Date(invoice.due_at).toLocaleDateString() : "—"}</td>
                <td>{formatCurrency(invoice.total_minor / 100)}</td>
                <td>{formatCurrency(invoice.adjustments_minor / 100)}</td>
                <td><span className={"subscription-status " + invoice.status}>{invoice.status}</span></td>
                <td>{adjustable ? <button className="subscription-view-button" onClick={() => { setSelectedInvoice(invoice); setAdjustmentAmount(""); setAdjustmentReason(""); setError(""); }}>Adjust</button> : invoice.has_pending_payment ? "Review payment first" : "—"}</td>
              </tr>;
            })}
            {!loading && invoices.length === 0 && <tr><td colSpan="8">No invoices have been issued yet.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </div>
  );
}

function Subscriptions() {
  const demo = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";
  return demo ? <DemoSubscriptions /> : <LiveSubscriptions />;
}

export default Subscriptions;
