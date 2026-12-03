
import { useState, useEffect } from "react";
import {
  Search,
  CheckCircle,
  Clock,
  XCircle,
  Wallet,
  Eye,
  Filter,
  Receipt,
  CalendarDays,
  CreditCard,
  Percent,
  Image as ImageIcon,
  ZoomIn,
  X,
} from "lucide-react";
import "./PaymentVerification.css";

const SETTINGS_KEY = "foodhub_platform_settings";
const PAYMENTS_KEY = "foodhub_payment_submissions";
const SUBSCRIPTIONS_KEY = "foodhub_merchant_subscriptions";
const INVOICES_KEY = "foodhub_merchant_invoices";
const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";

const defaultSettings = {
  monthlySubscription: "199",
  transactionFee: "1",
  gracePeriod: "5",
};

const demoPayments = [
  {
    id: "PAY-001",
    restaurant: "The Hungry Fork",
    owner: "Juan Dela Cruz",
    invoice: "INV-2026-001",
    amount: "₱199.00",
    reference: "123456789012",
    date: "Nov 23, 2026",
    status: "Pending",
    source: "demo",
    receiptImage: null,
    receiptFileName: "",
  },
  {
    id: "PAY-002",
    restaurant: "Bella's Kitchen",
    owner: "Maria Santos",
    invoice: "INV-2026-002",
    amount: "₱599.00",
    reference: "987654321098",
    date: "Nov 22, 2026",
    status: "Approved",
    source: "demo",
    receiptImage: null,
    receiptFileName: "",
  },
  {
    id: "PAY-003",
    restaurant: "Grill House",
    owner: "Pedro Reyes",
    invoice: "INV-2026-003",
    amount: "₱199.00",
    reference: "456789123012",
    date: "Nov 21, 2026",
    status: "Rejected",
    source: "demo",
    receiptImage: null,
    receiptFileName: "",
  },
  {
    id: "PAY-004",
    restaurant: "Sweet Cravings",
    owner: "Ana Garcia",
    invoice: "INV-2026-004",
    amount: "₱399.00",
    reference: "789123456012",
    date: "Nov 23, 2026",
    status: "Pending",
    source: "demo",
    receiptImage: null,
    receiptFileName: "",
  },
];

/* -------------------------------------------------------
   GENERAL HELPERS
------------------------------------------------------- */

function formatCurrency(amount) {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPaymentDate(date) {
  if (!date) return "Date unavailable";

  const parsedDate = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) return date;

  return parsedDate.toLocaleDateString("en-PH", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function readStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (error) {
    console.error(`Unable to read ${key}:`, error);
    return fallback;
  }
}

function loadMerchantPayments() {
  const submissions = readStorage(PAYMENTS_KEY, []);

  if (!Array.isArray(submissions)) return [];

  return submissions.map((payment) => ({
    id: payment.id,
    merchantEmail: payment.merchantEmail || "",
    restaurant: payment.restaurant || "Merchant Account",
    owner: payment.owner || "Restaurant Owner",
    invoice: payment.invoiceNumber || "No invoice number",
    amount: formatCurrency(payment.amount),
    reference: payment.referenceNumber || "Not provided",
    date: formatPaymentDate(payment.paymentDate),
    status: payment.status || "Pending",
    source: "merchant",
    receiptImage: payment.receiptImage || null,
    receiptFileName: payment.receiptFileName || "",
    receiptMimeType: payment.receiptMimeType || "",
    rejectionReason:
      payment.rejectionReason ||
      payment.rejection_reason ||
      "",
    billingPeriodStartDate:
      payment.billingPeriodStartDate || "",
    billingPeriodEndDate:
      payment.billingPeriodEndDate || "",
  }));
}

/* -------------------------------------------------------
   DATE HELPERS
------------------------------------------------------- */

function getValidDate(value) {
  if (!value) return null;

  const match = String(value).match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);

    const date = new Date(year, month, day);

    return date.getFullYear() === year &&
      date.getMonth() === month &&
      date.getDate() === day
      ? date
      : null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateOnly(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days
  );
}

function addOneMonth(date) {
  const result = new Date(
    date.getFullYear(),
    date.getMonth(),
    1
  );

  const originalDay = date.getDate();
  result.setMonth(result.getMonth() + 1);

  const lastDayOfTargetMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();

  result.setDate(Math.min(originalDay, lastDayOfTargetMonth));

  return result;
}

function formatInvoiceDate(value) {
  const date = getValidDate(value);

  if (!date) return value || "";

  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

/* -------------------------------------------------------
   INVOICE HELPERS
------------------------------------------------------- */

function getInvoiceSequence(invoiceNumber) {
  const match = String(invoiceNumber || "").match(
    /^INV-\d{4}-(\d+)$/i
  );

  return match ? Number(match[1]) : 0;
}

function getNextInvoiceNumber(merchantEmail, year) {
  const normalizedEmail = normalizeEmail(merchantEmail);

  const invoices = readStorage(INVOICES_KEY, []);
  const payments = readStorage(PAYMENTS_KEY, []);

  let highestSequence = 0;

  if (Array.isArray(invoices)) {
    invoices.forEach((invoice) => {
      const invoiceYear = Number(
        invoice.invoiceYear ||
        String(invoice.invoiceNumber || "").slice(4, 8)
      );

      if (
        normalizeEmail(invoice.merchantEmail) === normalizedEmail &&
        invoiceYear === year
      ) {
        highestSequence = Math.max(
          highestSequence,
          getInvoiceSequence(invoice.invoiceNumber)
        );
      }
    });
  }

  if (Array.isArray(payments)) {
    payments.forEach((payment) => {
      const paymentYear = Number(
        String(payment.invoiceNumber || "").slice(4, 8)
      );

      if (
        normalizeEmail(payment.merchantEmail) === normalizedEmail &&
        paymentYear === year
      ) {
        highestSequence = Math.max(
          highestSequence,
          getInvoiceSequence(payment.invoiceNumber)
        );
      }
    });
  }

  return `INV-${year}-${String(highestSequence + 1).padStart(3, "0")}`;
}

/*
 * Creates the next subscription invoice.
 * Checks existing invoices to prevent duplicates.
 */

function createNextInvoice(
  merchantEmail,
  previousInvoice,
  previousPeriodEnd,
  settings
) {
  const normalizedEmail = normalizeEmail(merchantEmail);

  if (!normalizedEmail || !previousPeriodEnd) {
    return null;
  }

  const previousEndDate = getValidDate(previousPeriodEnd);

  if (!previousEndDate) return null;

  const periodStart = addDays(previousEndDate, 1);
  const nextMonth = addOneMonth(periodStart);
  const periodEnd = addDays(nextMonth, -1);

  const startDate = toDateOnly(periodStart);
  const endDate = toDateOnly(periodEnd);

  const invoices = readStorage(INVOICES_KEY, []);
  const existingInvoices = Array.isArray(invoices)
    ? invoices
    : [];

  const alreadyExists = existingInvoices.some(
    (invoice) =>
      normalizeEmail(invoice.merchantEmail) === normalizedEmail &&
      invoice.billingPeriodStartDate === startDate &&
      invoice.billingPeriodEndDate === endDate
  );

  if (alreadyExists) {
    return existingInvoices.find(
      (invoice) =>
        normalizeEmail(invoice.merchantEmail) === normalizedEmail &&
        invoice.billingPeriodStartDate === startDate &&
        invoice.billingPeriodEndDate === endDate
    );
  }

  const invoiceNumber = getNextInvoiceNumber(
    normalizedEmail,
    periodStart.getFullYear()
  );

  const subscriptionAmount =
    Number(settings.monthlySubscription) || 0;

  const transactionFees = 0;
  const totalAmount = subscriptionAmount + transactionFees;

  const newInvoice = {
    id: `INVREC-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,
    merchantEmail: normalizedEmail,
    invoiceNumber,
    invoiceYear: periodStart.getFullYear(),
    billingPeriodStartDate: startDate,
    billingPeriodEndDate: endDate,
    dueDate: startDate,
    subscriptionAmount,
    transactionFees,
    totalAmount,
    amount: totalAmount,
    status:
      periodStart > new Date()
        ? "Upcoming"
        : "Pending",
    source: "subscription",
    createdAt: new Date().toISOString(),
    previousInvoiceNumber: previousInvoice || "",
  };

  localStorage.setItem(
    INVOICES_KEY,
    JSON.stringify([...existingInvoices, newInvoice])
  );

  console.log("FoodHub: Next invoice created:", newInvoice);

  return newInvoice;
}

/*
 * IMPORTANT FIX:
 *
 * Older subscription records may not have lastInvoiceNumber.
 * This function now recovers it from the approved payment
 * associated with the subscription.
 *
 * It also derives the previous billing-period end date
 * from the existing subscription expiry date when necessary.
 */

function ensureNextInvoiceForMerchant(merchantEmail, settings) {
  const normalizedEmail = normalizeEmail(merchantEmail);

  if (!normalizedEmail) return null;

  const subscriptions = readStorage(SUBSCRIPTIONS_KEY, {});
  const payments = readStorage(PAYMENTS_KEY, []);

  if (
    !subscriptions ||
    typeof subscriptions !== "object" ||
    Array.isArray(subscriptions)
  ) {
    return null;
  }

  const subscription = subscriptions[normalizedEmail];

  if (!subscription || subscription.status !== "Active") {
    return null;
  }

  const merchantPayments = Array.isArray(payments)
    ? payments.filter(
        (payment) =>
          normalizeEmail(payment.merchantEmail) === normalizedEmail &&
          String(payment.status || "").toLowerCase() === "approved"
      )
    : [];

  // Prefer the payment that activated this subscription.
  let previousPayment = merchantPayments.find(
    (payment) => payment.id === subscription.lastPaymentId
  );

  // Fallback to the most recent approved payment.
  if (!previousPayment) {
    previousPayment = [...merchantPayments].sort(
      (a, b) =>
        new Date(b.submittedAt || 0).getTime() -
        new Date(a.submittedAt || 0).getTime()
    )[0];
  }

  const lastInvoiceNumber =
    subscription.lastInvoiceNumber ||
    previousPayment?.invoiceNumber ||
    "";

  if (!lastInvoiceNumber) {
    console.warn(
      `FoodHub: No approved invoice found for ${normalizedEmail}`
    );
    return null;
  }

  // Prefer the payment's actual billing-period end date.
  let previousPeriodEnd =
    previousPayment?.billingPeriodEndDate || "";

  // Older payment records may not contain billing dates.
  // Derive the previous period end from subscription expiry.
  if (!previousPeriodEnd && subscription.expiryDate) {
    const expiryDate = getValidDate(subscription.expiryDate);

    if (expiryDate) {
      previousPeriodEnd = toDateOnly(
        addDays(expiryDate, -1)
      );
    }
  }

  if (!previousPeriodEnd) {
    console.warn(
      `FoodHub: Cannot determine previous billing period for ${normalizedEmail}`
    );
    return null;
  }

  // Recover the missing lastInvoiceNumber in the subscription.
  if (!subscription.lastInvoiceNumber) {
    subscriptions[normalizedEmail] = {
      ...subscription,
      lastInvoiceNumber,
      updatedAt: new Date().toISOString(),
    };

    localStorage.setItem(
      SUBSCRIPTIONS_KEY,
      JSON.stringify(subscriptions)
    );
  }

  return createNextInvoice(
    normalizedEmail,
    lastInvoiceNumber,
    previousPeriodEnd,
    settings
  );
}

/* -------------------------------------------------------
   SUBSCRIPTION ACTIVATION
------------------------------------------------------- */

function activateMerchantSubscription(
  merchantEmail,
  paymentId,
  invoiceData = {}
) {
  const normalizedEmail = normalizeEmail(merchantEmail);

  if (!normalizedEmail) {
    throw new Error("Merchant email is missing.");
  }

  if (!paymentId) {
    throw new Error("Payment ID is missing.");
  }

  const subscriptions = readStorage(SUBSCRIPTIONS_KEY, {});

  if (
    !subscriptions ||
    typeof subscriptions !== "object" ||
    Array.isArray(subscriptions)
  ) {
    throw new Error("Subscription storage contains invalid data.");
  }

  const existing = subscriptions[normalizedEmail] || {};

  const processedPaymentIds = Array.isArray(
    existing.processedPaymentIds
  )
    ? existing.processedPaymentIds
    : [];

  const processedInvoiceKeys = Array.isArray(
    existing.processedInvoiceKeys
  )
    ? existing.processedInvoiceKeys
    : [];

  const invoiceNumber = invoiceData.invoiceNumber || "";

  const invoiceKey = invoiceNumber
    ? `${normalizedEmail}::${invoiceNumber}`
    : "";

  // Prevent processing the same payment twice.
  if (processedPaymentIds.includes(paymentId)) {
    return {
      alreadyProcessed: true,
      duplicateInvoice: false,
      expiryDate: existing.expiryDate,
    };
  }

  // Prevent extending a subscription twice for one invoice.
  if (
    invoiceKey &&
    (
      processedInvoiceKeys.includes(invoiceKey) ||
      existing.lastInvoiceNumber === invoiceNumber
    )
  ) {
    subscriptions[normalizedEmail] = {
      ...existing,
      processedPaymentIds: [
        ...processedPaymentIds,
        paymentId,
      ],
      processedInvoiceKeys: Array.from(
        new Set([...processedInvoiceKeys, invoiceKey])
      ),
      updatedAt: new Date().toISOString(),
    };

    localStorage.setItem(
      SUBSCRIPTIONS_KEY,
      JSON.stringify(subscriptions)
    );

    return {
      alreadyProcessed: false,
      duplicateInvoice: true,
      expiryDate: existing.expiryDate,
    };
  }

  const approvalDate = new Date();

  const invoicePeriodStart = getValidDate(
    invoiceData.billingPeriodStartDate
  );

  const invoicePeriodEnd = getValidDate(
    invoiceData.billingPeriodEndDate
  );

  let newExpiry;

  if (invoicePeriodEnd) {
    newExpiry = addDays(invoicePeriodEnd, 1);
  } else {
    const existingExpiry = getValidDate(existing.expiryDate);

    const extensionStart =
      existingExpiry && existingExpiry > approvalDate
        ? existingExpiry
        : approvalDate;

    newExpiry = addOneMonth(extensionStart);
  }

  const updatedStartDate = invoicePeriodStart
    ? invoicePeriodStart.toISOString()
    : existing.startDate || approvalDate.toISOString();

  subscriptions[normalizedEmail] = {
    ...existing,
    merchantEmail: normalizedEmail,
    status: "Active",
    startDate: updatedStartDate,
    expiryDate: newExpiry.toISOString(),
    lastPaymentId: paymentId,
    lastInvoiceNumber:
      invoiceNumber || existing.lastInvoiceNumber || "",
    processedPaymentIds: [
      ...processedPaymentIds,
      paymentId,
    ],
    processedInvoiceKeys: invoiceKey
      ? Array.from(
          new Set([...processedInvoiceKeys, invoiceKey])
        )
      : processedInvoiceKeys,
    updatedAt: approvalDate.toISOString(),
  };

  localStorage.setItem(
    SUBSCRIPTIONS_KEY,
    JSON.stringify(subscriptions)
  );

  return {
    alreadyProcessed: false,
    duplicateInvoice: false,
    expiryDate: newExpiry.toISOString(),
  };
}

/* -------------------------------------------------------
   MAIN COMPONENT
------------------------------------------------------- */

function DemoPaymentVerification() {
  const [payments, setPayments] = useState(demoPayments);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [enlargedReceipt, setEnlargedReceipt] = useState(false);
  const [settings, setSettings] = useState(defaultSettings);

  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionError, setRejectionError] = useState("");

  useEffect(() => {
    function loadSettings() {
      const saved = readStorage(SETTINGS_KEY, null);

      if (saved) {
        setSettings({
          ...defaultSettings,
          ...saved,
        });
      }
    }

    function loadPayments() {
      const merchantPayments = loadMerchantPayments();
      setPayments([...merchantPayments, ...demoPayments]);
    }

    function initializeUpcomingInvoices() {
      const subscriptions = readStorage(SUBSCRIPTIONS_KEY, {});

      if (
        !subscriptions ||
        typeof subscriptions !== "object" ||
        Array.isArray(subscriptions)
      ) {
        return;
      }

      const currentSettings = {
        ...defaultSettings,
        ...readStorage(SETTINGS_KEY, {}),
      };

      Object.keys(subscriptions).forEach((email) => {
        try {
          ensureNextInvoiceForMerchant(email, currentSettings);
        } catch (error) {
          console.error(
            `Unable to create next invoice for ${email}:`,
            error
          );
        }
      });
    }

    loadSettings();
    loadPayments();
    initializeUpcomingInvoices();

    function handleStorageChange(event) {
      if (!event.key || event.key === SETTINGS_KEY) {
        loadSettings();
      }

      if (!event.key || event.key === PAYMENTS_KEY) {
        loadPayments();
      }
    }

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setEnlargedReceipt(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const monthlyPrice =
    Number(settings.monthlySubscription) || 0;

  const transactionRate =
    Number(settings.transactionFee) || 0;

  const gracePeriod =
    Number(settings.gracePeriod) || 0;

  const filters = ["All", "Pending", "Approved", "Rejected"];

  const filteredPayments = payments.filter((payment) => {
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      payment.restaurant.toLowerCase().includes(search) ||
      payment.owner.toLowerCase().includes(search) ||
      payment.id.toLowerCase().includes(search) ||
      payment.reference.toLowerCase().includes(search) ||
      payment.invoice.toLowerCase().includes(search);

    const matchesFilter =
      activeFilter === "All" || payment.status === activeFilter;

    return matchesSearch && matchesFilter;
  });

  const pendingCount = payments.filter(
    (payment) => payment.status === "Pending"
  ).length;

  const approvedCount = payments.filter(
    (payment) => payment.status === "Approved"
  ).length;

  const rejectedCount = payments.filter(
    (payment) => payment.status === "Rejected"
  ).length;

  function updatePaymentStatus(id, status, reason = "") {
    const payment = payments.find((item) => item.id === id);

    if (!payment || payment.status !== "Pending") return;

    if (status === "Rejected" && !reason.trim()) {
      setRejectionError(
        "Please enter a reason for rejecting this payment."
      );
      return;
    }

    if (status === "Approved") {
      const confirmed = window.confirm(
        `Are you sure you want to approve this payment?\n\n${payment.restaurant}\n${payment.amount}`
      );

      if (!confirmed) return;
    }

    const verifiedAt = new Date().toISOString();
    let duplicateInvoiceApproval = false;

    if (payment.source === "merchant") {
      try {
        const submissions = readStorage(PAYMENTS_KEY, []);

        if (!Array.isArray(submissions)) {
          throw new Error("Payment storage contains invalid data.");
        }

        const originalSubmission = submissions.find(
          (item) => item.id === id
        );

        if (!originalSubmission) {
          alert(
            "Payment submission could not be found. Please refresh and try again."
          );
          return;
        }

        if (status === "Approved") {
          const activationResult = activateMerchantSubscription(
            originalSubmission.merchantEmail,
            id,
            {
              invoiceNumber: originalSubmission.invoiceNumber,
              billingPeriodStartDate:
                originalSubmission.billingPeriodStartDate,
              billingPeriodEndDate:
                originalSubmission.billingPeriodEndDate,
            }
          );

          duplicateInvoiceApproval =
            activationResult.duplicateInvoice;

          const currentSettings = {
            ...defaultSettings,
            ...readStorage(SETTINGS_KEY, {}),
          };

          ensureNextInvoiceForMerchant(
            originalSubmission.merchantEmail,
            currentSettings
          );
        }

        const updatedSubmissions = submissions.map((item) =>
          item.id === id
            ? {
                ...item,
                status,
                verifiedAt,
                ...(status === "Rejected"
                  ? {
                      rejectionReason: reason.trim(),
                      rejectedAt: verifiedAt,
                    }
                  : {
                      rejectionReason: "",
                    }),
                ...(duplicateInvoiceApproval
                  ? {
                      duplicateInvoiceSubmission: true,
                    }
                  : {}),
              }
            : item
        );

        localStorage.setItem(
          PAYMENTS_KEY,
          JSON.stringify(updatedSubmissions)
        );
      } catch (error) {
        console.error(
          "Unable to process merchant payment:",
          error
        );

        alert(
          error.message ||
            "Unable to save the payment status. Please try again."
        );

        return;
      }
    }

    const updatedPayment = {
      ...payment,
      status,
      rejectionReason: status === "Rejected" ? reason.trim() : "",
    };

    setPayments((currentPayments) =>
      currentPayments.map((item) =>
        item.id === id ? updatedPayment : item
      )
    );

    setSelectedPayment(null);
    setEnlargedReceipt(false);
    setShowRejectForm(false);
    setRejectionReason("");
    setRejectionError("");

    if (payment.source !== "merchant") {
      alert(
        `Demo payment ${status.toLowerCase()} successfully. No real GCash transaction was processed.`
      );
    } else if (status === "Rejected") {
      alert("Merchant payment rejected successfully.");
    } else if (duplicateInvoiceApproval) {
      alert(
        "Payment submission approved. This invoice was already processed, so the subscription was NOT extended again."
      );
    } else {
      alert(
        "Merchant payment approved and subscription activated successfully. The next invoice has been checked or generated."
      );
    }
  }

  function openPaymentReview(payment) {
    setEnlargedReceipt(false);
    setShowRejectForm(false);
    setRejectionReason("");
    setRejectionError("");
    setSelectedPayment(payment);
  }

  function closePaymentReview() {
    setSelectedPayment(null);
    setEnlargedReceipt(false);
    setShowRejectForm(false);
    setRejectionReason("");
    setRejectionError("");
  }

  return (
    <div className="payment-page">
      <div className="payment-heading">
        <div>
          <h1>Payment Verification</h1>
          <p>
            Review and verify merchant GCash payment submissions.
          </p>
        </div>

        <div className="payment-method-label">
          <Wallet size={18} />
          <span>GCash Manual Verification</span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "12px",
            padding: "20px",
          }}
        >
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <CreditCard size={20} color="#2563eb" />
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>
              MONTHLY SUBSCRIPTION
            </span>
          </div>

          <h2 style={{ margin: "14px 0 5px", color: "#172033" }}>
            {formatCurrency(monthlyPrice)}
          </h2>

          <p style={{ margin: 0, color: "#64748b", fontSize: "13px" }}>
            Current merchant subscription
          </p>
        </div>

        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "12px",
            padding: "20px",
          }}
        >
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <Percent size={20} color="#2563eb" />
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>
              TRANSACTION FEE
            </span>
          </div>

          <h2 style={{ margin: "14px 0 5px", color: "#172033" }}>
            {transactionRate}%
          </h2>

          <p style={{ margin: 0, color: "#64748b", fontSize: "13px" }}>
            Merchant-confirmed completed food orders
          </p>
        </div>

        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "12px",
            padding: "20px",
          }}
        >
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <CalendarDays size={20} color="#2563eb" />
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b" }}>
              GRACE PERIOD
            </span>
          </div>

          <h2 style={{ margin: "14px 0 5px", color: "#172033" }}>
            {gracePeriod} Days
          </h2>

          <p style={{ margin: 0, color: "#64748b", fontSize: "13px" }}>
            Current administrator billing setting
          </p>
        </div>
      </div>

      <div className="payment-stats">
        <div className="payment-stat-card">
          <div className="payment-stat-icon orange">
            <Clock size={21} />
          </div>
          <div>
            <span>Pending Verification</span>
            <h2>{pendingCount}</h2>
          </div>
        </div>

        <div className="payment-stat-card">
          <div className="payment-stat-icon green">
            <CheckCircle size={21} />
          </div>
          <div>
            <span>Approved Payments</span>
            <h2>{approvedCount}</h2>
          </div>
        </div>

        <div className="payment-stat-card">
          <div className="payment-stat-icon red">
            <XCircle size={21} />
          </div>
          <div>
            <span>Rejected Payments</span>
            <h2>{rejectedCount}</h2>
          </div>
        </div>

        <div className="payment-stat-card">
          <div className="payment-stat-icon blue">
            <Receipt size={21} />
          </div>
          <div>
            <span>Total Submissions</span>
            <h2>{payments.length}</h2>
          </div>
        </div>
      </div>

      <section className="payment-table-panel">
        <div className="payment-table-heading">
          <div>
            <h3>Merchant Payment Submissions</h3>
            <p>
              Check submitted payment information before approval.
            </p>
          </div>
        </div>

        <div className="payment-toolbar">
          <div className="payment-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search restaurant, payment ID or reference..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>

          <div className="payment-filter-label">
            <Filter size={16} />
            <span>Filter:</span>
          </div>

          <div className="payment-filters">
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

        <div className="payment-table-wrapper">
          <table className="payment-table">
            <thead>
              <tr>
                <th>PAYMENT ID</th>
                <th>RESTAURANT</th>
                <th>INVOICE</th>
                <th>AMOUNT</th>
                <th>GCASH REFERENCE</th>
                <th>SUBMITTED</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {filteredPayments.length > 0 ? (
                filteredPayments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="payment-id">{payment.id}</td>

                    <td>
                      <div className="payment-restaurant">
                        <strong>{payment.restaurant}</strong>
                        <span>{payment.owner}</span>
                      </div>
                    </td>

                    <td>{payment.invoice}</td>
                    <td className="payment-amount">{payment.amount}</td>
                    <td>{payment.reference}</td>
                    <td>{payment.date}</td>

                    <td>
                      <span
                        className={`payment-status ${payment.status.toLowerCase()}`}
                      >
                        {payment.status}
                      </span>
                    </td>

                    <td>
                      <button
                        className="payment-view-button"
                        onClick={() => openPaymentReview(payment)}
                      >
                        <Eye size={16} />
                        Review
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="payment-empty">
                    No payment submissions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="payment-table-footer">
          Showing {filteredPayments.length} of {payments.length} submissions
        </div>
      </section>

      {selectedPayment && (
        <div
          className="payment-modal-overlay"
          onClick={closePaymentReview}
        >
          <div
            className="payment-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="payment-modal-header">
              <div>
                <h2>Review Payment</h2>
                <p>{selectedPayment.id}</p>
              </div>

              <button
                className="payment-modal-close"
                onClick={closePaymentReview}
              >
                ×
              </button>
            </div>

            <div className="payment-details">
              <div className="payment-detail-row">
                <span>Restaurant</span>
                <strong>{selectedPayment.restaurant}</strong>
              </div>

              <div className="payment-detail-row">
                <span>Merchant</span>
                <strong>{selectedPayment.owner}</strong>
              </div>

              <div className="payment-detail-row">
                <span>Invoice</span>
                <strong>{selectedPayment.invoice}</strong>
              </div>

              {selectedPayment.billingPeriodStartDate && (
                <div className="payment-detail-row">
                  <span>Billing Period Start</span>
                  <strong>
                    {selectedPayment.billingPeriodStartDate}
                  </strong>
                </div>
              )}

              {selectedPayment.billingPeriodEndDate && (
                <div className="payment-detail-row">
                  <span>Billing Period End</span>
                  <strong>
                    {selectedPayment.billingPeriodEndDate}
                  </strong>
                </div>
              )}

              <div className="payment-detail-row">
                <span>Amount submitted</span>
                <strong>{selectedPayment.amount}</strong>
              </div>

              <div className="payment-detail-row">
                <span>GCash reference</span>
                <strong>{selectedPayment.reference}</strong>
              </div>

              <div className="payment-detail-row">
                <span>Submission date</span>
                <strong>{selectedPayment.date}</strong>
              </div>

              <div className="payment-detail-row">
                <span>Status</span>
                <strong>{selectedPayment.status}</strong>
              </div>
            </div>

            <div
              style={{
                marginTop: "22px",
                padding: "16px",
                border: "1px solid #e5e7eb",
                borderRadius: "12px",
                background: "#f8fafc",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "9px",
                  marginBottom: "14px",
                  color: "#172033",
                }}
              >
                <Receipt size={21} />
                <strong>GCash Payment Receipt</strong>
              </div>

              {selectedPayment.receiptImage ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setEnlargedReceipt(true)}
                    aria-label="Enlarge GCash payment receipt"
                    style={{
                      display: "block",
                      width: "100%",
                      padding: 0,
                      border: "1px solid #cbd5e1",
                      borderRadius: "8px",
                      overflow: "hidden",
                      background: "#ffffff",
                      cursor: "zoom-in",
                      position: "relative",
                    }}
                  >
                    <img
                      src={selectedPayment.receiptImage}
                      alt="Merchant-uploaded GCash payment receipt"
                      style={{
                        display: "block",
                        width: "100%",
                        maxHeight: "480px",
                        objectFit: "contain",
                      }}
                    />

                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "7px",
                        padding: "10px",
                        background: "#eff6ff",
                        color: "#1d4ed8",
                        fontSize: "13px",
                        fontWeight: 700,
                      }}
                    >
                      <ZoomIn size={17} />
                      Click to enlarge receipt
                    </span>
                  </button>

                  {selectedPayment.receiptFileName && (
                    <p
                      style={{
                        margin: "10px 0 0",
                        color: "#64748b",
                        fontSize: "12px",
                        overflowWrap: "anywhere",
                      }}
                    >
                      <ImageIcon
                        size={14}
                        style={{
                          display: "inline",
                          verticalAlign: "middle",
                          marginRight: "5px",
                        }}
                      />
                      {selectedPayment.receiptFileName}
                    </p>
                  )}
                </div>
              ) : (
                <div
                  style={{
                    padding: "28px 15px",
                    textAlign: "center",
                    color: "#64748b",
                    background: "#ffffff",
                    border: "1px dashed #cbd5e1",
                    borderRadius: "8px",
                  }}
                >
                  <ImageIcon
                    size={30}
                    style={{ marginBottom: "8px" }}
                  />
                  <p style={{ margin: 0, fontWeight: 600 }}>
                    No receipt image available
                  </p>
                  <span style={{ fontSize: "12px" }}>
                    This submission does not contain an uploaded receipt.
                  </span>
                </div>
              )}
            </div>

            {selectedPayment.status === "Pending" ? (
              <>
                {!showRejectForm ? (
                  <div className="payment-modal-actions">
                    <button
                      className="payment-reject-button"
                      onClick={() => {
                        setShowRejectForm(true);
                        setRejectionReason("");
                        setRejectionError("");
                      }}
                    >
                      <XCircle size={17} />
                      Reject Payment
                    </button>

                    <button
                      className="payment-approve-button"
                      onClick={() =>
                        updatePaymentStatus(
                          selectedPayment.id,
                          "Approved"
                        )
                      }
                    >
                      <CheckCircle size={17} />
                      Approve Payment
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      marginTop: "20px",
                      padding: "16px",
                      border: "1px solid #fecaca",
                      borderRadius: "10px",
                      background: "#fff7f7",
                    }}
                  >
                    <h3
                      style={{
                        margin: "0 0 8px",
                        color: "#b42318",
                        fontSize: "16px",
                      }}
                    >
                      Reject Payment
                    </h3>

                    <p
                      style={{
                        margin: "0 0 12px",
                        color: "#64748b",
                        fontSize: "13px",
                      }}
                    >
                      Explain why this payment is being rejected. The
                      merchant will be able to see this reason.
                    </p>

                    <textarea
                      value={rejectionReason}
                      onChange={(event) => {
                        setRejectionReason(event.target.value);
                        setRejectionError("");
                      }}
                      placeholder="Enter the reason for rejecting this payment..."
                      rows={4}
                      maxLength={500}
                      style={{
                        display: "block",
                        width: "100%",
                        boxSizing: "border-box",
                        padding: "12px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "8px",
                        fontFamily: "inherit",
                        fontSize: "14px",
                        resize: "vertical",
                      }}
                    />

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginTop: "5px",
                        color: "#64748b",
                        fontSize: "11px",
                      }}
                    >
                      <span>Required field</span>
                      <span>{rejectionReason.length}/500</span>
                    </div>

                    {rejectionError && (
                      <p
                        style={{
                          color: "#b42318",
                          fontSize: "13px",
                          margin: "8px 0 0",
                        }}
                      >
                        {rejectionError}
                      </p>
                    )}

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: "10px",
                        marginTop: "15px",
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowRejectForm(false);
                          setRejectionReason("");
                          setRejectionError("");
                        }}
                        style={{
                          padding: "10px 16px",
                          border: "1px solid #cbd5e1",
                          borderRadius: "7px",
                          background: "#ffffff",
                          cursor: "pointer",
                          fontWeight: 600,
                        }}
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updatePaymentStatus(
                            selectedPayment.id,
                            "Rejected",
                            rejectionReason
                          )
                        }
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "7px",
                          padding: "10px 16px",
                          border: "none",
                          borderRadius: "7px",
                          background: "#dc2626",
                          color: "#ffffff",
                          cursor: "pointer",
                          fontWeight: 600,
                        }}
                      >
                        <XCircle size={16} />
                        Confirm Rejection
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div>
                <p className="payment-processed-note">
                  This payment has already been processed.
                </p>

                {selectedPayment.status === "Rejected" &&
                  selectedPayment.rejectionReason && (
                    <p
                      style={{
                        padding: "12px",
                        borderRadius: "8px",
                        background: "#fff1f0",
                        color: "#b42318",
                        fontSize: "13px",
                      }}
                    >
                      <strong>Rejection reason:</strong>{" "}
                      {selectedPayment.rejectionReason}
                    </p>
                  )}
              </div>
            )}

            <div className="payment-warning">
              <CalendarDays size={17} />
              <span>
                Demo only. Always confirm the actual GCash transaction
                independently before approving a real payment.
              </span>
            </div>
          </div>
        </div>
      )}

      {enlargedReceipt && selectedPayment?.receiptImage && (
        <div
          onClick={() => setEnlargedReceipt(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            background: "rgba(0, 0, 0, 0.92)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
          }}
        >
          <button
            type="button"
            onClick={() => setEnlargedReceipt(false)}
            aria-label="Close enlarged receipt"
            style={{
              position: "absolute",
              top: "20px",
              right: "24px",
              width: "44px",
              height: "44px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "1px solid rgba(255,255,255,0.35)",
              borderRadius: "50%",
              background: "rgba(255,255,255,0.12)",
              color: "#ffffff",
              cursor: "pointer",
            }}
          >
            <X size={25} />
          </button>

          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "12px",
            }}
          >
            <p
              style={{
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 600,
                textAlign: "center",
                margin: 0,
              }}
            >
              {selectedPayment.restaurant} — {selectedPayment.invoice}
            </p>

            <img
              src={selectedPayment.receiptImage}
              alt="Enlarged GCash payment receipt"
              style={{
                maxWidth: "100%",
                maxHeight: "calc(100% - 55px)",
                objectFit: "contain",
                borderRadius: "8px",
                background: "#ffffff",
              }}
            />

            <span
              style={{
                color: "#cbd5e1",
                fontSize: "12px",
              }}
            >
              Click outside the image or press ESC to close
            </span>
          </div>
        </div>
      )}

      <p style={{ color: "#64748b", fontSize: "12px", marginTop: "20px" }}>
        Demo storage only. Merchant submissions and verification statuses
        are stored in this browser. A secure shared backend is still required
        for production.
      </p>
    </div>
  );
}

function LivePaymentVerification() {
  const [payments, setPayments] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [workingId, setWorkingId] = useState("");

  useEffect(() => {
    let active = true;
    async function loadPayments() {
      try {
        const response = await fetch("/api/admin/billing/payments", { credentials: "same-origin" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Payment submissions could not be loaded.");
        if (active) { setPayments(payload.payments || []); setErrorMessage(""); }
      } catch (error) {
        if (active) setErrorMessage(error.message || "Payment submissions could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadPayments();
    const refresh = window.setInterval(loadPayments, 30000);
    return () => { active = false; window.clearInterval(refresh); };
  }, []);

  async function reviewPayment(payment, decision) {
    if (decision === "approved" && !window.confirm(
      `Approve ${formatCurrency(payment.amount_minor / 100)} for ${payment.restaurant}?\n\nConfirm only after independently checking the actual GCash transaction. A receipt image alone is not proof.`
    )) return;
    const reason = decision === "rejected"
      ? window.prompt("Enter a reason the merchant can act on:") || ""
      : "";
    if (decision === "rejected" && !reason.trim()) return;

    setWorkingId(payment.id);
    setErrorMessage("");
    try {
      const response = await fetch(`/api/admin/billing/payments/${payment.id}/verify`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          decision,
          reason,
          confirmedGcashTransaction: decision === "approved",
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Payment review could not be saved.");
      const refreshed = await fetch("/api/admin/billing/payments", { credentials: "same-origin" });
      const next = await refreshed.json();
      if (!refreshed.ok) throw new Error(next.error || "Payment was reviewed, but the list could not refresh.");
      setPayments(next.payments || []);
    } catch (error) {
      setErrorMessage(error.message || "Payment review could not be saved.");
    } finally {
      setWorkingId("");
    }
  }

  const query = searchTerm.trim().toLowerCase();
  const filtered = payments.filter((payment) => {
    const matchesFilter = activeFilter === "All" || payment.status === activeFilter.toLowerCase();
    const matchesSearch = [payment.restaurant, payment.owner, payment.invoice_number, payment.reference_number]
      .some((value) => String(value || "").toLowerCase().includes(query));
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="payment-page">
      <div className="payment-heading">
        <div><h1>Payment Verification</h1><p>Check GCash transactions independently before approving submitted invoices.</p></div>
        <div className="payment-method-label"><Wallet size={18} /><span>GCash Manual Verification</span></div>
      </div>
      {errorMessage && <p className="payment-live-error" role="alert">{errorMessage}</p>}
      <section className="payment-table-panel">
        <div className="payment-table-heading">
          <div><h3>Merchant Payment Submissions</h3><p>{payments.filter((payment) => payment.status === "pending").length} waiting for review</p></div>
        </div>
        <div className="payment-toolbar">
          <div className="payment-search"><Search size={18} /><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search restaurant, invoice, or reference" /></div>
          <div className="payment-filters">{["All", "Pending", "Approved", "Rejected"].map((filter) => (
            <button key={filter} className={activeFilter === filter ? "selected" : ""} onClick={() => setActiveFilter(filter)}>{filter}</button>
          ))}</div>
        </div>
        {loading ? <p className="payment-live-empty">Loading submissions…</p> : filtered.length === 0 ? (
          <p className="payment-live-empty">No payment submissions match this view.</p>
        ) : (
          <div className="payment-live-list">
            {filtered.map((payment) => (
              <article className="payment-live-card" key={payment.id}>
                <div className="payment-live-card-main">
                  <div><strong>{payment.restaurant}</strong><span>{payment.owner}</span></div>
                  <div><strong>{payment.invoice_number}</strong><span>Reference {payment.reference_number}</span></div>
                  <div><strong>{formatCurrency(payment.amount_minor / 100)}</strong><span>Paid {formatPaymentDate(payment.payment_date)}</span></div>
                  <span className={`payment-live-status ${payment.status}`}>{payment.status}</span>
                </div>
                <div className="payment-live-card-actions">
                  <a href={payment.receiptUrl} target="_blank" rel="noreferrer">Open private receipt</a>
                  {payment.status === "pending" && <>
                    <button disabled={workingId === payment.id} onClick={() => reviewPayment(payment, "approved")}>{workingId === payment.id ? "Saving…" : "Approve after verification"}</button>
                    <button className="payment-reject-button" disabled={workingId === payment.id} onClick={() => reviewPayment(payment, "rejected")}>Reject</button>
                  </>}
                </div>
                {payment.rejection_reason && <p className="payment-live-reason">Rejection reason: {payment.rejection_reason}</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function PaymentVerification() {
  return DEMO_MODE ? <DemoPaymentVerification /> : <LivePaymentVerification />;
}

export default PaymentVerification;
