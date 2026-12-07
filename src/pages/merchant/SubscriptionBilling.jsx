
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  CreditCard,
  Wallet,
  Receipt,
  CalendarDays,
  CheckCircle,
  Clock,
  AlertCircle,
  Upload,
  Send,
  Image as ImageIcon,
  X,
} from "lucide-react";
import "./SubscriptionBilling.css";

const SETTINGS_KEY = "foodhub_platform_settings";
const PAYMENTS_KEY = "foodhub_payment_submissions";
const SUBSCRIPTIONS_KEY = "foodhub_merchant_subscriptions";
const INVOICES_KEY = "foodhub_merchant_invoices";
const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const DEFAULT_SETTINGS = {
  monthlySubscription: "199",
  transactionFee: "1",
  gracePeriod: "5",
};

/* -------------------------------------------------------
   GENERAL HELPERS
------------------------------------------------------- */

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

/*
  Resolve merchant email using the provided email first.
  If it does not match any invoice, use the invoice email
  when only one merchant exists in the invoice records.
*/
function resolveMerchantEmail(providedEmail) {
  const email = normalizeEmail(providedEmail);
  const invoices = readStorage(INVOICES_KEY, []);

  if (!Array.isArray(invoices)) {
    return email || "merchant@foodhub.com";
  }

  if (
    email &&
    invoices.some(
      invoice =>
        normalizeEmail(invoice.merchantEmail) === email
    )
  ) {
    return email;
  }

  const invoiceEmails = [
    ...new Set(
      invoices
        .map(invoice => normalizeEmail(invoice.merchantEmail))
        .filter(Boolean)
    ),
  ];

  if (invoiceEmails.length === 1) {
    return invoiceEmails[0];
  }

  return email || "merchant@foodhub.com";
}

function parseLocalDate(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : new Date(
          value.getFullYear(),
          value.getMonth(),
          value.getDate()
        );
  }

  const stringValue = String(value).trim();

  const match = stringValue.match(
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

  const parsed = new Date(stringValue);

  if (Number.isNaN(parsed.getTime())) return null;

  return new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
}

function addMonths(date, months) {
  if (!date) return null;

  const result = new Date(
    date.getFullYear(),
    date.getMonth() + months,
    1
  );

  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();

  result.setDate(Math.min(date.getDate(), lastDay));

  return result;
}

function addDays(date, days) {
  if (!date) return null;

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days
  );
}

function toDateOnly(date) {
  if (!date || Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return "Not available";

  const date =
    value instanceof Date
      ? value
      : parseLocalDate(value);

  if (!date || Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-PH", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function manilaDateForInput() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

function formatCurrency(amount) {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getPaymentStatus(payment) {
  return String(payment?.status || "").trim().toLowerCase();
}

function getInvoiceStatus(invoice, payments) {
  const matchingPayments = payments.filter(
    payment =>
      payment.invoiceNumber === invoice.invoiceNumber
  );

  if (
    matchingPayments.some(
      payment => getPaymentStatus(payment) === "approved"
    )
  ) {
    return "Paid";
  }

  if (
    matchingPayments.some(
      payment => getPaymentStatus(payment) === "pending"
    )
  ) {
    return "Pending Verification";
  }

  if (
    matchingPayments.some(
      payment => getPaymentStatus(payment) === "rejected"
    )
  ) {
    return "Payment Rejected";
  }

  return invoice.status || "Upcoming";
}

function getInvoiceAmount(invoice) {
  if (invoice.totalAmount !== undefined) {
    return Number(invoice.totalAmount) || 0;
  }

  if (invoice.amount !== undefined) {
    return Number(invoice.amount) || 0;
  }

  return (
    (Number(invoice.subscriptionAmount) || 0) +
    (Number(invoice.transactionFees) || 0)
  );
}

/* -------------------------------------------------------
   MAIN COMPONENT
------------------------------------------------------- */

function DemoSubscriptionBilling({
  merchantEmail = "merchant@foodhub.com",
}) {
  const normalizedEmail = useMemo(() => resolveMerchantEmail(merchantEmail), [merchantEmail]);

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [subscription, setSubscription] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);

  const [paymentReference, setPaymentReference] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("199");
  const [paymentDate, setPaymentDate] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);

  const [receiptImage, setReceiptImage] = useState("");
  const [receiptFileName, setReceiptFileName] = useState("");
  const [receiptError, setReceiptError] = useState("");

  /* -------------------------------------------------------
     LOAD DATA
  ------------------------------------------------------- */

  const loadSettings = useCallback(() => {
    const saved = readStorage(SETTINGS_KEY, null);

    if (saved && typeof saved === "object") {
      setSettings({
        ...DEFAULT_SETTINGS,
        ...saved,
      });
    }
  }, []);

  const loadPaymentHistory = useCallback(() => {
    const payments = readStorage(PAYMENTS_KEY, []);

    if (!Array.isArray(payments)) {
      setPaymentHistory([]);
      return;
    }

    const merchantPayments = payments
      .filter(
        payment =>
          normalizeEmail(payment.merchantEmail) === normalizedEmail
      )
      .sort(
        (a, b) =>
          new Date(b.submittedAt || b.paymentDate || 0).getTime() -
          new Date(a.submittedAt || a.paymentDate || 0).getTime()
      );

    setPaymentHistory(merchantPayments);
  }, [normalizedEmail]);

  const loadInvoices = useCallback(() => {
    const savedInvoices = readStorage(INVOICES_KEY, []);

    if (!Array.isArray(savedInvoices)) {
      setInvoices([]);
      return;
    }

    const merchantInvoices = savedInvoices
      .filter(
        invoice =>
          normalizeEmail(invoice.merchantEmail) === normalizedEmail
      )
      .sort((a, b) => {
        const dateA = parseLocalDate(a.billingPeriodStartDate);
        const dateB = parseLocalDate(b.billingPeriodStartDate);

        return (dateA?.getTime() || 0) -
          (dateB?.getTime() || 0);
      });

    setInvoices(merchantInvoices);
  }, [normalizedEmail]);

  const loadSubscription = useCallback(() => {
    const savedSubscriptions = readStorage(
      SUBSCRIPTIONS_KEY,
      {}
    );

    let records = [];

    if (Array.isArray(savedSubscriptions)) {
      records = savedSubscriptions;
    } else if (
      savedSubscriptions &&
      typeof savedSubscriptions === "object"
    ) {
      records = Object.entries(savedSubscriptions).map(
        ([email, record]) => ({
          ...(record && typeof record === "object" ? record : {}),
          merchantEmail:
            record?.merchantEmail ||
            record?.email ||
            email,
        })
      );
    }

    const matching = records.find(
      record =>
        normalizeEmail(
          record.merchantEmail ||
          record.email ||
          record.ownerEmail
        ) === normalizedEmail
    );

    setSubscription(matching || null);
  }, [normalizedEmail]);

  const reloadAllData = useCallback(() => {
    loadSettings();
    loadPaymentHistory();
    loadInvoices();
    loadSubscription();
  }, [loadSettings, loadPaymentHistory, loadInvoices, loadSubscription]);

  useEffect(() => {
    const initialLoad = window.setTimeout(reloadAllData, 0);

    function handleStorageChange(event) {
      if (
        !event.key ||
        event.key === SETTINGS_KEY ||
        event.key === PAYMENTS_KEY ||
        event.key === SUBSCRIPTIONS_KEY ||
        event.key === INVOICES_KEY
      ) {
        reloadAllData();
      }
    }

    window.addEventListener("storage", handleStorageChange);

    // Also refresh when this page becomes visible again.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        reloadAllData();
      }
    }

    window.addEventListener("focus", reloadAllData);
    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.clearTimeout(initialLoad);
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("focus", reloadAllData);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [reloadAllData]);

  /* -------------------------------------------------------
     SELECT CURRENT INVOICE
  ------------------------------------------------------- */

  const invoiceDetails = useMemo(() => {
    if (invoices.length > 0) {
      const invoiceWithStatus = invoices.map(invoice => ({
        ...invoice,
        calculatedStatus: getInvoiceStatus(
          invoice,
          paymentHistory
        ),
      }));

      const unpaidInvoices = invoiceWithStatus.filter(
        invoice => invoice.calculatedStatus !== "Paid"
      );

      return (
        unpaidInvoices[0] ||
        invoiceWithStatus[invoiceWithStatus.length - 1]
      );
    }

    // Compatibility fallback for merchants without invoice records.
    if (subscription) {
      const expiryDate = parseLocalDate(
        subscription.expiryDate ||
        subscription.nextBillingDate
      );

      const startDate = parseLocalDate(subscription.startDate);

      if (expiryDate) {
        const periodEnd = addDays(expiryDate, -1);
        const periodStart =
          startDate || addMonths(expiryDate, -1);

        return {
          invoiceNumber:
            subscription.lastInvoiceNumber || "INV-2026-001",
          merchantEmail: normalizedEmail,
          billingPeriodStartDate: toDateOnly(periodStart),
          billingPeriodEndDate: toDateOnly(periodEnd),
          subscriptionAmount:
            Number(settings.monthlySubscription) || 0,
          transactionFees: 0,
          totalAmount:
            Number(settings.monthlySubscription) || 0,
          dueDate: toDateOnly(expiryDate),
          calculatedStatus: "Pending Payment",
        };
      }
    }

    return null;
  }, [
    invoices,
    paymentHistory,
    subscription,
    settings,
    normalizedEmail,
  ]);

  const currentInvoice = invoiceDetails;
  const currentInvoiceNumber = currentInvoice?.invoiceNumber || "";

  const currentInvoicePayments = paymentHistory.filter(
    payment =>
      payment.invoiceNumber === currentInvoiceNumber
  );

  const approvedPayment = currentInvoicePayments.find(
    payment => getPaymentStatus(payment) === "approved"
  );

  const pendingPayment = currentInvoicePayments.find(
    payment => getPaymentStatus(payment) === "pending"
  );

  const rejectedPayment = currentInvoicePayments.find(
    payment => getPaymentStatus(payment) === "rejected"
  );

  const isInvoicePaid = Boolean(approvedPayment);
  const isPaymentPending = Boolean(pendingPayment);

  const invoiceSubscriptionAmount = currentInvoice
    ? Number(currentInvoice.subscriptionAmount) ||
      Number(settings.monthlySubscription) ||
      0
    : Number(settings.monthlySubscription) || 0;

  const invoiceTransactionFees = currentInvoice
    ? Number(currentInvoice.transactionFees) || 0
    : 0;

  const invoiceTotal = currentInvoice
    ? getInvoiceAmount(currentInvoice)
    : invoiceSubscriptionAmount + invoiceTransactionFees;

  const amountDue = isInvoicePaid ? 0 : invoiceTotal;

  const invoiceStartDate = currentInvoice?.billingPeriodStartDate;
  const invoiceEndDate = currentInvoice?.billingPeriodEndDate;

  const invoicePeriod =
    invoiceStartDate && invoiceEndDate
      ? `${formatDate(invoiceStartDate)} – ${formatDate(invoiceEndDate)}`
      : "Not available";

  const invoiceDueDate = currentInvoice?.dueDate
    ? formatDate(currentInvoice.dueDate)
    : currentInvoice?.billingPeriodStartDate
      ? formatDate(currentInvoice.billingPeriodStartDate)
      : "Not available";

  const invoiceStatus = isInvoicePaid
    ? "Paid"
    : isPaymentPending
      ? "Pending Verification"
      : rejectedPayment
        ? "Payment Rejected"
        : currentInvoice?.calculatedStatus ||
          currentInvoice?.status ||
          "No Invoice";

  const nextBillingDate = currentInvoice?.billingPeriodStartDate
    ? formatDate(currentInvoice.billingPeriodStartDate)
    : subscription?.expiryDate
      ? formatDate(subscription.expiryDate)
      : "Not available";

  /* -------------------------------------------------------
     PAYMENT FORM STATE
  ------------------------------------------------------- */

  useEffect(() => {
    const timer = window.setTimeout(() => setPaymentAmount(amountDue.toFixed(2)), 0);
    return () => window.clearTimeout(timer);
  }, [amountDue, currentInvoiceNumber]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (isPaymentPending) {
        setPaymentSubmitted(true);
        setPaymentMessage("Your payment submission is awaiting administrator verification.");
      } else {
        setPaymentSubmitted(false);
        setPaymentMessage("");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isPaymentPending, isInvoicePaid, currentInvoiceNumber]);

  /* -------------------------------------------------------
     RECEIPT UPLOAD
  ------------------------------------------------------- */

  function handleReceiptChange(event) {
    const file = event.target.files?.[0];

    setReceiptError("");

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setReceiptError(
        "Please upload a JPG, PNG, or WebP image."
      );
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setReceiptError(
        "Receipt image must not exceed 5 MB."
      );
      event.target.value = "";
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      try {
        const maxDimension = 1600;

        const scale = Math.min(
          1,
          maxDimension / Math.max(image.width, image.height)
        );

        const canvas = document.createElement("canvas");

        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);

        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error("Unable to process receipt image.");
        }

        context.drawImage(
          image,
          0,
          0,
          canvas.width,
          canvas.height
        );

        const compressedImage = canvas.toDataURL(
          "image/jpeg",
          0.75
        );

        setReceiptImage(compressedImage);
        setReceiptFileName(file.name);
      } catch (error) {
        console.error("Receipt processing failed:", error);
        setReceiptError(
          "Unable to process this image. Please try another."
        );
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setReceiptError(
        "Unable to read this image. Please try another."
      );
    };

    image.src = objectUrl;
    event.target.value = "";
  }

  function removeReceipt() {
    setReceiptImage("");
    setReceiptFileName("");
    setReceiptError("");
  }

  /* -------------------------------------------------------
     SUBMIT PAYMENT
  ------------------------------------------------------- */

  function handlePaymentSubmit(event) {
    event.preventDefault();

    if (!currentInvoice || !currentInvoiceNumber) {
      setPaymentMessage(
        "No invoice is currently available. Please contact the administrator."
      );
      return;
    }

    if (isInvoicePaid) {
      setPaymentMessage(
        "This invoice has already been paid and approved."
      );
      return;
    }

    if (isPaymentPending) {
      setPaymentMessage(
        "A payment for this invoice is already awaiting administrator verification."
      );
      return;
    }

    if (!invoiceStartDate || !invoiceEndDate) {
      setPaymentMessage(
        "The billing period is unavailable. Please contact the administrator."
      );
      return;
    }

    const amount = Number(paymentAmount);

    if (
      !paymentReference.trim() ||
      !paymentDate ||
      !paymentAmount ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setPaymentMessage(
        "Please complete all payment details."
      );
      return;
    }

    if (Math.abs(amount - amountDue) > 0.009) {
      setPaymentMessage(
        `Please enter the exact invoice amount: ${formatCurrency(amountDue)}.`
      );
      return;
    }

    if (!receiptImage) {
      setReceiptError(
        "Please upload your GCash payment receipt before submitting."
      );
      return;
    }

    const newPayment = {
      id: `PAY-${Date.now()}`,
      merchantEmail: normalizedEmail,
      invoiceNumber: currentInvoiceNumber,
      billingPeriodStartDate: invoiceStartDate,
      billingPeriodEndDate: invoiceEndDate,
      restaurant:
        subscription?.restaurant ||
        subscription?.restaurantName ||
        "My Restaurant",
      amount,
      referenceNumber: paymentReference.trim(),
      paymentDate,
      submittedAt: new Date().toISOString(),
      status: "Pending",
      method: "GCash",
      receiptImage,
      receiptFileName,
      receiptMimeType: "image/jpeg",
    };

    try {
      const existingPayments = readStorage(PAYMENTS_KEY, []);

      const updatedPayments = [
        newPayment,
        ...(Array.isArray(existingPayments)
          ? existingPayments
          : []),
      ];

      localStorage.setItem(
        PAYMENTS_KEY,
        JSON.stringify(updatedPayments)
      );

      setPaymentHistory(previous => [
        newPayment,
        ...previous,
      ]);

      setPaymentSubmitted(true);
      setPaymentMessage(
        "Your payment details and receipt have been saved. Your submission is awaiting administrator verification."
      );

      setPaymentReference("");
      setPaymentDate("");
      setReceiptImage("");
      setReceiptFileName("");
      setReceiptError("");
    } catch (error) {
      console.error("Unable to save payment:", error);
      setPaymentMessage(
        "Unable to save your payment and receipt. Please try a smaller image or try again."
      );
    }
  }

  /* -------------------------------------------------------
     RENDER
  ------------------------------------------------------- */

  return (
    <div className="billing-page">
      <div className="billing-page-heading">
        <div>
          <h2>Subscription & Billing</h2>
          <p>
            Manage your FoodHub subscription, invoices, and payments.
          </p>
        </div>

        <div className="billing-plan-badge">
          <CheckCircle size={16} />
          Hybrid Plan
        </div>
      </div>

      <div className="billing-summary-grid">
        <div className="billing-summary-card">
          <div className="billing-summary-icon blue">
            <CreditCard size={22} />
          </div>
          <div>
            <span>Monthly Subscription</span>
            <h3>{formatCurrency(invoiceSubscriptionAmount)}</h3>
            <small>Current invoice subscription fee</small>
          </div>
        </div>

        <div className="billing-summary-card">
          <div className="billing-summary-icon purple">
            <Receipt size={22} />
          </div>
          <div>
            <span>Transaction Fee</span>
            <h3>{settings.transactionFee}%</h3>
            <small>Merchant-confirmed completed orders</small>
          </div>
        </div>

        <div className="billing-summary-card">
          <div className="billing-summary-icon orange">
            <CalendarDays size={22} />
          </div>
          <div>
            <span>Next Billing Period</span>
            <h3>{nextBillingDate}</h3>
            <small>Start of the next invoice period</small>
          </div>
        </div>

        <div className="billing-summary-card">
          <div className="billing-summary-icon green">
            <Wallet size={22} />
          </div>
          <div>
            <span>Current Invoice</span>
            <h3>{formatCurrency(amountDue)}</h3>
            <small
              className={
                isInvoicePaid
                  ? "billing-status-paid"
                  : "billing-status-pending"
              }
            >
              {isInvoicePaid ? (
                <CheckCircle size={13} />
              ) : (
                <Clock size={13} />
              )}
              {invoiceStatus}
            </small>
          </div>
        </div>
      </div>

      <div className="billing-content-grid">
        <section className="billing-panel billing-plan-panel">
          <div className="billing-panel-heading">
            <div>
              <h3>Your Subscription Plan</h3>
              <p>Your current FoodHub pricing arrangement</p>
            </div>
            <span className="billing-active-label">
              {subscription?.status || "Active Plan"}
            </span>
          </div>

          <div className="billing-plan-price">
            <strong>
              {formatCurrency(invoiceSubscriptionAmount)}
            </strong>
            <span>/ month</span>
          </div>

          <p className="billing-plan-description">
            Hybrid Subscription Plan
          </p>

          <div className="billing-plan-features">
            <div>
              <CheckCircle size={17} />
              {formatCurrency(invoiceSubscriptionAmount)} monthly subscription
            </div>
            <div>
              <CheckCircle size={17} />
              {settings.transactionFee}% fee on completed orders
            </div>
            <div>
              <CheckCircle size={17} />
              No fee on cancelled or rejected orders
            </div>
            <div>
              <CheckCircle size={17} />
              Delivery fees and tips excluded
            </div>
            <div>
              <CheckCircle size={17} />
              {settings.gracePeriod}-day payment grace period
            </div>
          </div>
        </section>

        <section className="billing-panel billing-invoice-panel">
          <div className="billing-panel-heading">
            <div>
              <h3>Current Invoice</h3>
              <p>
                {currentInvoiceNumber || "No invoice generated"}
              </p>
            </div>

            <span
              className="invoice-status"
              style={
                isInvoicePaid
                  ? {
                      background: "#e8f7ee",
                      color: "#16834a",
                    }
                  : undefined
              }
            >
              {isInvoicePaid ? (
                <CheckCircle size={13} />
              ) : (
                <Clock size={13} />
              )}
              {invoiceStatus}
            </span>
          </div>

          {currentInvoice ? (
            <>
              <div className="invoice-period">
                <CalendarDays size={17} />
                <div>
                  <span>Billing Period</span>
                  <strong>{invoicePeriod}</strong>
                </div>
              </div>

              <div className="invoice-breakdown">
                <div>
                  <span>Monthly Subscription</span>
                  <strong>
                    {formatCurrency(invoiceSubscriptionAmount)}
                  </strong>
                </div>

                <div>
                  <span>Completed Order Fees</span>
                  <strong>
                    {formatCurrency(invoiceTransactionFees)}
                  </strong>
                </div>

                <div className="invoice-total">
                  <span>Total Amount Due</span>
                  <strong>{formatCurrency(amountDue)}</strong>
                </div>
              </div>

              <div
                className="invoice-due-date"
                style={
                  isInvoicePaid
                    ? {
                        background: "#e8f7ee",
                        color: "#16834a",
                      }
                    : undefined
                }
              >
                {isInvoicePaid ? (
                  <CheckCircle size={16} />
                ) : (
                  <AlertCircle size={16} />
                )}

                {isInvoicePaid
                  ? `Payment approved on ${formatDate(
                      approvedPayment.verifiedAt ||
                      approvedPayment.paymentDate
                    )}.`
                  : `Payment due: ${invoiceDueDate}`}
              </div>
            </>
          ) : (
            <div className="billing-empty-history">
              <Receipt size={30} />
              <strong>No invoice available</strong>
              <p>
                Your next subscription invoice will appear here once generated by FoodHub.
              </p>
            </div>
          )}
        </section>
      </div>

      <section className="billing-panel billing-payment-panel">
        <div className="billing-panel-heading">
          <div>
            <h3>Submit GCash Payment</h3>
            <p>
              Submit your payment details and receipt for administrator verification.
            </p>
          </div>
          <div className="gcash-label">GCash Only</div>
        </div>

        {isInvoicePaid ? (
          <div className="billing-submission-success">
            <CheckCircle size={24} />
            <div>
              <strong>Invoice already paid</strong>
              <p>
                Your GCash payment has been approved by the FoodHub administrator.
              </p>
              <span>
                No further payment is required for this invoice.
              </span>
            </div>
          </div>
        ) : isPaymentPending || paymentSubmitted ? (
          <div className="billing-submission-success">
            <Clock size={24} />
            <div>
              <strong>Payment awaiting verification</strong>
              <p>{paymentMessage}</p>
              <span>
                Status: Pending administrator verification
              </span>
            </div>
          </div>
        ) : currentInvoice ? (
          <form
            className="billing-payment-form"
            onSubmit={handlePaymentSubmit}
          >
            <div className="billing-form-grid">
              <div className="billing-form-group">
                <label>Invoice Number</label>
                <input
                  value={currentInvoiceNumber}
                  readOnly
                />
              </div>

              <div className="billing-form-group">
                <label>Payment Amount (₱)</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={paymentAmount}
                  onChange={event =>
                    setPaymentAmount(event.target.value)
                  }
                  required
                />
              </div>

              <div className="billing-form-group">
                <label>GCash Reference Number</label>
                <input
                  type="text"
                  placeholder="Enter GCash reference number"
                  value={paymentReference}
                  onChange={event =>
                    setPaymentReference(event.target.value)
                  }
                  required
                />
              </div>

              <div className="billing-form-group">
                <label>Payment Date</label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={event =>
                    setPaymentDate(event.target.value)
                  }
                  required
                />
              </div>
            </div>

            <div className="billing-receipt-upload">
              <div className="billing-receipt-upload-heading">
                <Upload size={21} />
                <div>
                  <strong>GCash Payment Receipt</strong>
                  <p>
                    Upload a screenshot or image of your successful GCash transaction.
                  </p>
                </div>
              </div>

              {!receiptImage ? (
                <label className="billing-receipt-dropzone">
                  <ImageIcon size={30} />
                  <strong>Choose receipt image</strong>
                  <span>JPG, PNG, or WebP · Maximum 5 MB</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleReceiptChange}
                    hidden
                  />
                </label>
              ) : (
                <div className="billing-receipt-preview">
                  <img
                    src={receiptImage}
                    alt="GCash payment receipt preview"
                  />
                  <div className="billing-receipt-file-info">
                    <strong>{receiptFileName}</strong>
                    <span>Receipt ready for submission</span>
                  </div>
                  <button
                    type="button"
                    className="billing-remove-receipt"
                    onClick={removeReceipt}
                    aria-label="Remove receipt"
                  >
                    <X size={17} />
                  </button>
                </div>
              )}

              {receiptError && (
                <p className="billing-receipt-error">
                  {receiptError}
                </p>
              )}
            </div>

            {paymentMessage && (
              <p className="billing-form-message">
                {paymentMessage}
              </p>
            )}

            <button
              type="submit"
              className="billing-submit-button"
            >
              <Send size={17} />
              Submit Payment Details
            </button>
          </form>
        ) : (
          <div className="billing-empty-history">
            <AlertCircle size={30} />
            <strong>No invoice available for payment</strong>
            <p>
              Please wait for the administrator to generate your next invoice.
            </p>
          </div>
        )}
      </section>

      <section className="billing-panel billing-history-panel">
        <div className="billing-panel-heading">
          <div>
            <h3>Payment History</h3>
            <p>
              All your subscription payment submissions across invoices
            </p>
          </div>
        </div>

        {paymentHistory.length === 0 ? (
          <div className="billing-empty-history">
            <Receipt size={30} />
            <strong>No payment history yet</strong>
            <p>
              Your submitted payments will appear here.
            </p>
          </div>
        ) : (
          <div className="billing-payment-history-list">
            {paymentHistory.map(payment => {
              const rejectionReason =
                payment.rejectionReason ||
                payment.rejection_reason ||
                payment.reason ||
                payment.adminNote ||
                payment.reviewNote;

              const status = getPaymentStatus(payment);
              const isRejected = status === "rejected";
              const isApproved = status === "approved";

              return (
                <div
                  className="billing-history-item"
                  key={payment.id}
                >
                  <div>
                    <strong>{payment.invoiceNumber}</strong>
                    <p>
                      GCash Reference: {payment.referenceNumber}
                    </p>
                    <small>
                      Payment Date: {payment.paymentDate}
                    </small>

                    {payment.receiptImage && (
                      <small>Receipt attached</small>
                    )}

                    {isRejected && (
                      <div
                        style={{
                          marginTop: "10px",
                          padding: "10px",
                          background: "#fff1f0",
                          border: "1px solid #f5c2c0",
                          borderRadius: "6px",
                          color: "#b42318",
                        }}
                      >
                        <strong>Reason for rejection:</strong>
                        <p style={{ margin: "5px 0 0" }}>
                          {rejectionReason ||
                            "No rejection reason was provided by the administrator."}
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <strong>
                      {formatCurrency(payment.amount)}
                    </strong>
                    <small
                      style={
                        isApproved
                          ? { color: "#16834a" }
                          : isRejected
                            ? { color: "#b42318" }
                            : undefined
                      }
                    >
                      {payment.status}
                    </small>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <p className="billing-demo-note">
        Demo interface: pricing, invoices, and payment submissions
        are stored in this browser only. Receipt images are compressed
        before browser-local storage. Secure production invoice and
        payment management requires a shared backend.
      </p>
    </div>
  );
}

function LiveSubscriptionBilling() {
  const [billing, setBilling] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [paymentFeedback, setPaymentFeedback] = useState(null);
  const [submittingInvoice, setSubmittingInvoice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadBilling() {
      try {
        const response = await fetch("/api/merchant/billing", { credentials: "same-origin" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Billing details could not be loaded.");
        if (active) setBilling(payload);
      } catch (error) {
        if (active) setErrorMessage(error.message || "Billing details could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadBilling();
    const refresh = window.setInterval(loadBilling, 30000);
    return () => { active = false; window.clearInterval(refresh); };
  }, []);

  async function submitPayment(event, invoice) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPaymentFeedback(null);
    setSubmittingInvoice(invoice.id);
    const form = new FormData(formElement);
    try {
      const response = await fetch(`/api/merchant/billing/invoices/${invoice.id}/payments`, {
        method: "POST",
        credentials: "same-origin",
        body: form,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Payment submission failed.");
      const refreshed = await fetch("/api/merchant/billing", { credentials: "same-origin" });
      const nextBilling = await refreshed.json();
      if (!refreshed.ok) throw new Error(nextBilling.error || "Payment was saved, but billing could not refresh.");
      setBilling(nextBilling);
      setPaymentFeedback({ invoiceId: invoice.id, tone: "success", message: "Payment submitted. It is awaiting administrator verification." });
      formElement.reset();
    } catch (error) {
      setPaymentFeedback({ invoiceId: invoice.id, message: error.message || "Payment submission failed." });
    } finally {
      setSubmittingInvoice("");
    }
  }

  const subscription = billing?.subscription;
  const tenantStatus = billing?.tenantStatus;
  const subscriptionStatus = subscription?.status;
  const paymentSettings = billing?.paymentSettings;
  const invoices = billing?.invoices || [];
  const periodEnd = (date) => date ? addDays(parseLocalDate(date), -1) : null;
  const money = (minor) => formatCurrency((Number(minor) || 0) / 100);

  return (
    <div className="billing-page">
      <header className="billing-page-heading">
        <div>
          <h2>Subscription &amp; Billing</h2>
          <p>Activation anniversary billing and completed-order fees.</p>
        </div>
      </header>

      {loading && <p className="billing-demo-note">Loading billing information…</p>}
      {errorMessage && <p className="billing-error" role="alert">{errorMessage}</p>}
      {(tenantStatus && tenantStatus !== "active") || subscriptionStatus === "suspended" || subscriptionStatus === "past_due" || subscriptionStatus === "payment_due" ? (
        <section className="billing-platform-status-note" role="status">
          <strong>{tenantStatus && tenantStatus !== "active"
            ? "Storefront status: " + tenantStatus
            : "Subscription status: " + subscriptionStatus}</strong>
          <p>{tenantStatus === "suspended" || subscriptionStatus === "suspended"
            ? "Customers cannot place orders while this restaurant or subscription is suspended. Review overdue invoices or contact FoodHub support."
            : tenantStatus === "closed"
              ? "This restaurant is closed and cannot accept customer orders."
              : tenantStatus && tenantStatus !== "active"
                ? "The restaurant is still pending activation and is not visible to customers."
                : "Payment is due. Submit payment for the outstanding invoice to avoid an interruption to customer orders."}</p>
        </section>
      ) : null}

      {!loading && !errorMessage && !subscription && (
        <section className="billing-panel">
          <h2>No active subscription</h2>
          <p>Billing details will appear here after FoodHub activates your restaurant.</p>
        </section>
      )}

      {subscription && (
        <>
          <section className="billing-panel">
            <h2>{subscription.plan_name || "FoodHub subscription"}</h2>
            <div className="invoice-breakdown">
              <div><span>Monthly subscription</span><strong>{money(subscription.monthly_price_minor)}</strong></div>
              <div><span>Completed-order fee</span><strong>{Number(subscription.transaction_fee_bps || 0) / 100}%</strong></div>
              <div><span>Billing anniversary</span><strong>Day {subscription.anchor_day || "—"} of each month</strong></div>
              <div><span>Grace period</span><strong>{subscription.grace_period_days} days</strong></div>
              <div><span>Subscription status</span><strong>{subscription.status}</strong></div>
              <div><span>Current service period</span><strong>
                {subscription.current_period_start && subscription.current_period_end
                  ? `${formatDate(subscription.current_period_start)} – ${formatDate(periodEnd(subscription.current_period_end))}`
                  : "Not scheduled yet"}
              </strong></div>
            </div>
          </section>

          <section className="billing-panel billing-invoice-panel">
            <h2>Invoices</h2>
            {invoices.length === 0 ? (
              <p>Your first invoice will appear after the billing scheduler processes your activation date.</p>
            ) : (
              <div className="live-invoice-list">
                {invoices.map((invoice) => (
                  <article className="live-invoice" key={invoice.id}>
                    <div className="live-invoice-heading">
                      <div><strong>{invoice.invoice_number}</strong><small>
                        {formatDate(invoice.billing_period_start)} – {formatDate(periodEnd(invoice.billing_period_end))}
                      </small></div>
                      <span className="invoice-status">{invoice.status}</span>
                    </div>
                    <div className="invoice-breakdown">
                      {(invoice.items || []).map((item, index) => (
                        <div key={`${invoice.id}-${index}`}><span>{item.description}</span><strong>{money(item.amount_minor)}</strong></div>
                      ))}
                      <div className="invoice-total"><span>Total</span><strong>{money(invoice.total_minor)}</strong></div>
                      <div><span>Due date</span><strong>{formatDate(String(invoice.due_at || "").slice(0, 10))}</strong></div>
                      <div><span>Grace period ends</span><strong>{formatDate(String(invoice.grace_period_ends_at || "").slice(0, 10))}</strong></div>
                    </div>
                    {invoice.payment && (
                      <div className="live-payment-status">
                        <strong>Payment {invoice.payment.status}</strong>
                        <span>Reference: {invoice.payment.reference_number}</span>
                        <span>Payment date: {formatDate(invoice.payment.payment_date)}</span>
                        {invoice.payment.rejection_reason && <span>Reason: {invoice.payment.rejection_reason}</span>}
                        {invoice.payment.receiptUrl && <a href={invoice.payment.receiptUrl} target="_blank" rel="noreferrer">View submitted receipt</a>}
                      </div>
                    )}
                    {["unpaid", "overdue"].includes(invoice.status) && invoice.payment?.status !== "pending" && paymentSettings?.gcash_mobile_number && (
                      <form className="billing-payment-form live-payment-form" onSubmit={(event) => submitPayment(event, invoice)}>
                        <div className="gcash-destination">
                          <strong>Send payment to GCash</strong>
                          <span>{paymentSettings.account_holder_display || "FoodHub"}</span>
                          <span>{paymentSettings.gcash_mobile_number}</span>
                          {paymentSettings.payment_instructions && <span>{paymentSettings.payment_instructions}</span>}
                        </div>
                        <p>Submit the exact total of <strong>{money(invoice.total_minor)}</strong> through GCash.</p>
                        <label>GCash reference number<input name="referenceNumber" autoComplete="off" minLength={6} maxLength={100} required /></label>
                        <label>Payment date<input name="paymentDate" type="date" max={manilaDateForInput()} required /></label>
                        <label>Receipt image<input name="receipt" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
                        {paymentFeedback?.invoiceId === invoice.id && <p className={`billing-payment-feedback ${paymentFeedback.tone || ""}`} role="status">{paymentFeedback.message}</p>}
                        <button className="billing-submit-button" type="submit" disabled={submittingInvoice === invoice.id}>
                          {submittingInvoice === invoice.id ? "Submitting…" : "Submit payment for verification"}
                        </button>
                      </form>
                    )}
                    {["unpaid", "overdue"].includes(invoice.status) && invoice.payment?.status !== "pending" && !paymentSettings?.gcash_mobile_number && (
                      <p className="billing-payment-feedback">GCash payment details are being configured. Please contact FoodHub support before sending payment.</p>
                    )}
                  </article>
                ))}
              </div>
            )}
            <p className="billing-demo-note">Keep your GCash reference number. Payment approval is confirmed after FoodHub checks the actual transaction.</p>
          </section>
        </>
      )}
    </div>
  );
}

function SubscriptionBilling(props) {
  return DEMO_MODE ? <DemoSubscriptionBilling {...props} /> : <LiveSubscriptionBilling />;
}

export default SubscriptionBilling;
