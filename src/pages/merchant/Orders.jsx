
import { useState, useEffect } from "react";
import {
  Search,
  Eye,
  Check,
  X,
  Clock,
  ShoppingBag,
  ChefHat,
  PackageCheck,
  Truck
} from "lucide-react";

import "./Orders.css";

const CUSTOMER_STORAGE_KEY = "foodhub_customer_orders";
const SETTINGS_KEY = "foodhub_platform_settings";
const FEE_LEDGER_KEY = "foodhub_transaction_fee_ledger";
const SELECTED_ORDER_KEY = "foodhub_selected_order_id";
const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";

const initialOrders = [
  {
    id: "ORD-1048",
    customer: "Maria Santos",
    phone: "09171234567",
    address: "Poblacion, Labason",
    items: [
      { name: "Chicken Burger", quantity: 2, price: 150 },
      { name: "Iced Tea", quantity: 1, price: 50 }
    ],
    total: 350,
    payment: "GCash",
    status: "Pending",
    time: "09:15 AM",
    instructions: "Less ice, please."
  },
  {
    id: "ORD-1047",
    customer: "Juan Dela Cruz",
    phone: "09181234567",
    address: "Purok 2, Labason",
    items: [
      { name: "Beef Burger", quantity: 2, price: 180 },
      { name: "French Fries", quantity: 1, price: 100 }
    ],
    total: 460,
    payment: "Cash on Delivery",
    status: "Confirmed",
    time: "09:08 AM",
    instructions: "Please call upon arrival."
  },
  {
    id: "ORD-1046",
    customer: "Ana Reyes",
    phone: "09191234567",
    address: "Poblacion, Labason",
    items: [
      { name: "Chicken Meal", quantity: 2, price: 220 }
    ],
    total: 440,
    payment: "GCash",
    status: "Preparing",
    time: "08:52 AM",
    instructions: "No spicy sauce."
  },
  {
    id: "ORD-1045",
    customer: "Pedro Garcia",
    phone: "09201234567",
    address: "Sitio Riverside, Labason",
    items: [
      { name: "Family Pizza", quantity: 1, price: 550 },
      { name: "Soft Drinks", quantity: 2, price: 60 }
    ],
    total: 670,
    payment: "Cash on Delivery",
    status: "Cash on Delivery",
    time: "08:40 AM",
    instructions: "Extra ketchup."
  },
  {
    id: "ORD-1044",
    customer: "Sofia Cruz",
    phone: "09211234567",
    address: "Purok 4, Labason",
    items: [
      { name: "Pasta Meal", quantity: 2, price: 180 }
    ],
    total: 360,
    payment: "GCash",
    status: "Completed",
    time: "08:20 AM",
    instructions: ""
  },
  {
    id: "ORD-1043",
    customer: "Mark Villanueva",
    phone: "09221234567",
    address: "Poblacion, Labason",
    items: [
      { name: "Chicken Burger", quantity: 1, price: 150 }
    ],
    total: 150,
    payment: "Cash on Delivery",
    status: "Rejected",
    time: "08:05 AM",
    instructions: ""
  }
];

const statusOptions = [
  "All",
  "Pending",
  "Confirmed",
  "Preparing",
  "Ready",
  "Out for Delivery",
  "Delivered",
  "Completed",
  "Rejected"
];

function loadFeeLedger() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(FEE_LEDGER_KEY) || "[]"
    );

    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error("Could not load transaction fee ledger:", error);
    return [];
  }
}

// FoodHub billing cycle: 25th of one month through 24th of the next.
function getBillingPeriodDetails(dateValue) {
  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return {};
  }

  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  const startDate =
    day >= 25
      ? new Date(year, month, 25)
      : new Date(year, month - 1, 25);

  const endDate = new Date(
    startDate.getFullYear(),
    startDate.getMonth() + 1,
    24
  );

  const formatDate = (value) => {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");

    return `${y}-${m}-${d}`;
  };

  const billingPeriodStart = formatDate(startDate);
  const billingPeriodEnd = formatDate(endDate);

  return {
    billingPeriod: `${billingPeriodStart}_to_${billingPeriodEnd}`,
    billingPeriodStart,
    billingPeriodEnd
  };
}

// Update existing ledger entries without changing their fee amounts or statuses.
function migrateFeeLedgerBillingPeriods() {
  try {
    const ledger = loadFeeLedger();

    const updatedLedger = ledger.map((entry) => {
      if (!entry.completedAt) {
        return entry;
      }

      return {
        ...entry,
        ...getBillingPeriodDetails(entry.completedAt)
      };
    });

    if (JSON.stringify(ledger) !== JSON.stringify(updatedLedger)) {
      localStorage.setItem(
        FEE_LEDGER_KEY,
        JSON.stringify(updatedLedger)
      );

      console.log("FoodHub billing periods updated successfully.");
    }
  } catch (error) {
    console.error("Could not update billing periods:", error);
  }
}

function mapCustomerStatus(status) {
  const statuses = {
    "Pending Confirmation": "Pending",
    "Pending": "Pending",
    "Confirmed": "Confirmed",
    "Preparing": "Preparing",
    "Ready for Pickup": "Ready",
    "Ready": "Ready",
    "Out for Delivery": "Out for Delivery",
    "Delivered": "Delivered",
    "Completed": "Completed",
    "Cancelled": "Rejected",
    "Rejected": "Rejected"
  };

  return statuses[status] || "Pending";
}

function convertCustomerOrder(order) {
  const customer = order.customer || {};

  const createdAt = order.createdAt
    ? new Date(order.createdAt)
    : new Date();

  const items = (order.items || []).map((item) => ({
    name: item.name,
    quantity: Number(item.quantity || 1),
    price: Number(item.price || 0)
  }));

  const feeEntry = loadFeeLedger().find(
    (entry) => entry.orderNumber === order.orderNumber
  );

  return {
    id: order.orderNumber,
    sourceOrderNumber: order.orderNumber,
    merchantEmail: order.merchantEmail || "",
    customer: customer.fullName || customer.name || "Customer",
    phone: customer.phone || "Not provided",
    address: customer.address || "Address not provided",
    items,
    total: Number(
      order.total ??
      order.subtotal ??
      order.totalAmount ??
      0
    ),
    payment: order.paymentMethod || "Not specified",
    status: mapCustomerStatus(order.status),
    time: createdAt.toLocaleTimeString("en-PH", {
      hour: "2-digit",
      minute: "2-digit"
    }),
    instructions: customer.instructions || "",
    isCustomerOrder: true,
    merchantCompletedAt:
      order.merchantCompletedAt || feeEntry?.completedAt || null,
    transactionFee: feeEntry?.feeAmount ?? order.transactionFee,
    transactionFeeRate: feeEntry?.feeRate ?? order.transactionFeeRate,
    feeRecorded: Boolean(feeEntry)
  };
}

function convertApiOrder(order) {
  const createdAt = order.createdAt ? new Date(order.createdAt) : new Date();
  return {
    id: order.orderNumber,
    apiId: order.id,
    sourceOrderNumber: order.orderNumber,
    customer: order.customer?.fullName || "Customer",
    phone: order.customer?.phone || "Not provided",
    address: order.customer?.address || "Address not provided",
    items: order.items || [],
    total: Number(order.total || 0),
    payment: order.paymentMethod || "Not specified",
    status: mapCustomerStatus(order.status),
    time: createdAt.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" }),
    instructions: order.customer?.instructions || "",
    isCustomerOrder: true,
    merchantEmail: "server-authorized",
    merchantCompletedAt: order.merchantCompletedAt || null,
    transactionFee: order.transactionFee,
    transactionFeeRate: order.transactionFeeRate,
    feeRecorded: Boolean(order.feeRecorded),
  };
}

function loadOrders() {
  try {
    const saved = localStorage.getItem(CUSTOMER_STORAGE_KEY);

    const customerOrders = saved
      ? JSON.parse(saved)
      : [];

    const convertedOrders = Array.isArray(customerOrders)
      ? customerOrders.map(convertCustomerOrder)
      : [];

    return [
      ...convertedOrders,
      ...initialOrders
    ];
  } catch (error) {
    console.error("Could not load merchant orders:", error);
    return initialOrders;
  }
}

function getFoodSubtotal(order) {
  return (order.items || []).reduce(
    (sum, item) =>
      sum + Number(item.price || 0) * Number(item.quantity || 0),
    0
  );
}

function getTransactionFeeRate() {
  try {
    const settings = JSON.parse(
      localStorage.getItem(SETTINGS_KEY) || "{}"
    );

    const rate = Number(settings.transactionFee ?? 1);

    return Number.isFinite(rate) && rate >= 0
      ? rate
      : 1;
  } catch (error) {
    console.error("Could not load transaction fee settings:", error);
    return 1;
  }
}

function Orders() {
  const [orders, setOrders] = useState(() => DEMO_MODE ? loadOrders() : []);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [apiError, setApiError] = useState("");

  // Update existing fee ledger entries to the 25th-24th billing cycle.
  useEffect(() => {
    if (!DEMO_MODE) return undefined;
    migrateFeeLedgerBillingPeriods();
  }, []);

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    let cancelled = false;
    const refresh = async () => {
      try {
        const response = await fetch("/api/merchant/orders", { credentials: "same-origin" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Orders could not be loaded.");
        if (!cancelled) {
          const converted = result.orders.map(convertApiOrder);
          setOrders(converted);
          setSelectedOrder((current) => current ? converted.find((order) => order.apiId === current.apiId) || current : current);
          setApiError("");
        }
      } catch (error) {
        if (!cancelled) setApiError(error.message);
      }
    };
    refresh();
    const interval = window.setInterval(refresh, 20000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, []);

  // Automatically open the order selected from the Dashboard.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const selectedOrderId = sessionStorage.getItem(SELECTED_ORDER_KEY);
      if (!selectedOrderId) return;

      const matchingOrder = orders.find(
        (order) =>
          String(order.id) === selectedOrderId ||
          String(order.sourceOrderNumber || "") === selectedOrderId
      );

      if (matchingOrder) {
        setSelectedOrder(matchingOrder);
        setFilter("All");
        setSearch("");
      }
      sessionStorage.removeItem(SELECTED_ORDER_KEY);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [orders]);

  useEffect(() => {
    if (!DEMO_MODE) return undefined;
    const refreshOrders = () => {
      const refreshed = loadOrders();
      setOrders(refreshed);

      setSelectedOrder((current) => {
        if (!current) return null;

        return (
          refreshed.find((order) => order.id === current.id) ||
          current
        );
      });
    };

    const handleStorageChange = (event) => {
      if (
        event.key === CUSTOMER_STORAGE_KEY ||
        event.key === FEE_LEDGER_KEY
      ) {
        refreshOrders();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("foodhub-orders-updated", refreshOrders);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("foodhub-orders-updated", refreshOrders);
    };
  }, []);

  const updateStatus = (orderId, newStatus) => {
    const targetOrder = orders.find(
      (order) => order.id === orderId
    );

    if (!targetOrder) return;

    if (!DEMO_MODE) {
      const apiStatus = {
        Confirmed: "accepted",
        Rejected: "rejected",
        Preparing: "preparing",
        Ready: "ready_for_pickup",
        Completed: "completed",
      }[newStatus];
      if (!apiStatus) {
        setApiError("Delivery updates and completion confirmation are not connected yet.");
        return;
      }
      fetch(`/api/merchant/orders/${encodeURIComponent(targetOrder.apiId)}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: apiStatus }),
      }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Order update failed.");
        const updated = convertApiOrder(result.order);
        setOrders((current) => current.map((order) => order.apiId === updated.apiId ? updated : order));
        setSelectedOrder((current) => current?.apiId === updated.apiId ? updated : current);
        setApiError("");
      }).catch((error) => setApiError(error.message));
      return;
    }

    const now = new Date();
    let completionDetails = {};
    let feeWasNewlyRecorded = false;

    if (newStatus === "Completed" && targetOrder.isCustomerOrder) {
      if (
        targetOrder.status !== "Delivered" &&
        targetOrder.status !== "Completed"
      ) {
        alert("This order must be marked Delivered by the rider first.");
        return;
      }

      if (!targetOrder.sourceOrderNumber) {
        alert("This order is missing its original order number.");
        return;
      }

      if (!targetOrder.merchantEmail) {
        alert(
          "Cannot record the FoodHub fee because this order has no merchant email.\n\nThe order was not changed. Please check the original customer order."
        );
        return;
      }

      const existingLedger = loadFeeLedger();

      const existingEntry = existingLedger.find(
        (entry) =>
          entry.orderNumber === targetOrder.sourceOrderNumber
      );

      if (existingEntry) {
        completionDetails = {
          merchantCompletedAt:
            existingEntry.completedAt || now.toISOString(),
          transactionFee: Number(existingEntry.feeAmount || 0),
          transactionFeeRate: Number(existingEntry.feeRate || 0),
          feeRecorded: true
        };
      } else {
        const foodSubtotal = getFoodSubtotal(targetOrder);
        const feeRate = getTransactionFeeRate();
        const feeAmount = Number(
          ((foodSubtotal * feeRate) / 100).toFixed(2)
        );

        const completedAt = now.toISOString();

        const feeEntry = {
          id: `FEE-${targetOrder.sourceOrderNumber}`,
          orderNumber: targetOrder.sourceOrderNumber,
          merchantEmail: targetOrder.merchantEmail,
          restaurant: "The Hungry Fork",
          foodSubtotal,
          feeRate,
          feeAmount,
          currency: "PHP",
          completedAt,
          ...getBillingPeriodDetails(completedAt),
          status: "Unbilled",
          createdAt: completedAt
        };

        try {
          localStorage.setItem(
            FEE_LEDGER_KEY,
            JSON.stringify([...existingLedger, feeEntry])
          );

          completionDetails = {
            merchantCompletedAt: completedAt,
            transactionFee: feeAmount,
            transactionFeeRate: feeRate,
            feeRecorded: true
          };

          feeWasNewlyRecorded = true;
        } catch (error) {
          console.error("Could not save transaction fee:", error);

          alert(
            "The transaction fee could not be saved. The order was not completed. Please try again."
          );

          return;
        }
      }
    }

    const updatedOrders = orders.map((order) =>
      order.id === orderId
        ? {
            ...order,
            status: newStatus,
            ...completionDetails
          }
        : order
    );

    setOrders(updatedOrders);

    setSelectedOrder((current) =>
      current?.id === orderId
        ? {
            ...current,
            status: newStatus,
            ...completionDetails
          }
        : current
    );

    if (targetOrder.isCustomerOrder) {
      try {
        const saved = localStorage.getItem(CUSTOMER_STORAGE_KEY);
        const customerOrders = saved ? JSON.parse(saved) : [];

        const customerStatus = {
          Pending: "Pending Confirmation",
          Confirmed: "Confirmed",
          Preparing: "Preparing",
          Ready: "Ready for Pickup",
          "Out for Delivery": "Out for Delivery",
          Delivered: "Delivered",
          Completed: "Completed",
          Rejected: "Rejected"
        };

        const updatedCustomerOrders = customerOrders.map((order) =>
          order.orderNumber === targetOrder.sourceOrderNumber
            ? {
                ...order,
                status: customerStatus[newStatus] || newStatus,
                ...completionDetails
              }
            : order
        );

        localStorage.setItem(
          CUSTOMER_STORAGE_KEY,
          JSON.stringify(updatedCustomerOrders)
        );

        window.dispatchEvent(
          new Event("foodhub-orders-updated")
        );
      } catch (error) {
        console.error("Could not update customer order:", error);
      }
    }

    if (newStatus === "Completed" && targetOrder.isCustomerOrder) {
      if (feeWasNewlyRecorded) {
        alert(
          `Order completed successfully!\n\nFoodHub transaction fee recorded: ₱${Number(completionDetails.transactionFee).toFixed(2)}\nFee rate: ${completionDetails.transactionFeeRate}%\n\nThis fee has been saved to the Unbilled Transaction Fee Ledger.`
        );
      } else {
        alert(
          `Order completed successfully!\n\nThe FoodHub transaction fee was already recorded for this order. No duplicate fee was created.\n\nRecorded fee: ₱${Number(completionDetails.transactionFee || 0).toFixed(2)}`
        );
      }
    }
  };

  const filteredOrders = orders.filter((order) => {
    const matchesFilter =
      filter === "All" || order.status === filter;

    const matchesSearch =
      order.id.toLowerCase().includes(search.toLowerCase()) ||
      order.customer.toLowerCase().includes(search.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const counts = {
    Pending: orders.filter((o) => o.status === "Pending").length,
    Confirmed: orders.filter((o) => o.status === "Confirmed").length,
    Preparing: orders.filter((o) => o.status === "Preparing").length,
    Ready: orders.filter((o) => o.status === "Ready").length
  };

  const getStatusClass = (status) =>
    status.toLowerCase().replaceAll(" ", "-");

  return (
    <div className="merchant-orders-page">
      <div className="orders-welcome">
        <div>
          <h2>Order Management</h2>
          <p>Receive, process, and manage your restaurant orders.</p>
        </div>

        <div className="orders-live-indicator">
          <span />
          Customer Orders Connected
        </div>
      </div>

      <div className="orders-summary-grid">
        <div className="orders-summary-card">
          <div className="orders-summary-icon orange">
            <Clock size={21} />
          </div>
          <div>
            <span>Pending</span>
            <h3>{counts.Pending}</h3>
          </div>
        </div>

        <div className="orders-summary-card">
          <div className="orders-summary-icon blue">
            <ShoppingBag size={21} />
          </div>
          <div>
            <span>Confirmed</span>
            <h3>{counts.Confirmed}</h3>
          </div>
        </div>

        <div className="orders-summary-card">
          <div className="orders-summary-icon purple">
            <ChefHat size={21} />
          </div>
          <div>
            <span>Preparing</span>
            <h3>{counts.Preparing}</h3>
          </div>
        </div>

        <div className="orders-summary-card">
          <div className="orders-summary-icon green">
            <PackageCheck size={21} />
          </div>
          <div>
            <span>Ready</span>
            <h3>{counts.Ready}</h3>
          </div>
        </div>
      </div>

      <section className="orders-panel">
        <div className="orders-toolbar">
          <div>
            <h3>Customer Orders</h3>
            <p>Review and update incoming orders.</p>
          </div>

          <div className="orders-search">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search order or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="orders-filters">
          {statusOptions.map((status) => (
            <button
              key={status}
              className={filter === status ? "active" : ""}
              onClick={() => setFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="orders-table-wrapper">
          <table className="orders-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Time</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td><strong>{order.id}</strong></td>
                  <td>{order.customer}</td>
                  <td>
                    {order.items.reduce(
                      (sum, item) => sum + item.quantity,
                      0
                    )}
                  </td>
                  <td><strong>₱{order.total.toFixed(2)}</strong></td>
                  <td>{order.payment}</td>
                  <td>
                    <span className={`orders-status ${getStatusClass(order.status)}`}>
                      {order.status}
                    </span>
                  </td>
                  <td>{order.time}</td>
                  <td>
                    <button
                      className="orders-view-button"
                      onClick={() => setSelectedOrder(order)}
                      title="View order"
                    >
                      <Eye size={17} />
                    </button>
                  </td>
                </tr>
              ))}

              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan="8" className="orders-empty">
                    No orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedOrder && (
        <div
          className="orders-modal-overlay"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="orders-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="orders-modal-header">
              <div>
                <h3>Order Details</h3>
                <p>{selectedOrder.id}</p>
              </div>

              <button onClick={() => setSelectedOrder(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="orders-modal-body">
              <div className="orders-detail-section">
                <h4>Customer Information</h4>
                <p><strong>Name:</strong> {selectedOrder.customer}</p>
                <p><strong>Phone:</strong> {selectedOrder.phone}</p>
                <p><strong>Address:</strong> {selectedOrder.address}</p>
              </div>

              <div className="orders-detail-section">
                <h4>Ordered Items</h4>

                {selectedOrder.items.map((item, index) => (
                  <div className="orders-item-row" key={index}>
                    <span>
                      {item.quantity} × {item.name}
                    </span>
                    <strong>
                      ₱{(item.quantity * item.price).toFixed(2)}
                    </strong>
                  </div>
                ))}

                <div className="orders-total-row">
                  <strong>Food Subtotal</strong>
                  <strong>₱{getFoodSubtotal(selectedOrder).toFixed(2)}</strong>
                </div>
              </div>

              <div className="orders-detail-section">
                <h4>Payment & Delivery</h4>
                <p><strong>Payment:</strong> {selectedOrder.payment}</p>
                <p>
                  <strong>Instructions:</strong>{" "}
                  {selectedOrder.instructions || "None"}
                </p>
                <p>
                  <strong>Order time:</strong> {selectedOrder.time}
                </p>
              </div>

              <div className="orders-detail-section">
                <h4>Current Status</h4>

                <span className={`orders-status ${getStatusClass(selectedOrder.status)}`}>
                  {selectedOrder.status}
                </span>

                {selectedOrder.status === "Completed" && (
                  selectedOrder.feeRecorded ? (
                    <>
                      <p>
                        <strong>FoodHub fee:</strong>{" "}
                        ₱{Number(selectedOrder.transactionFee || 0).toFixed(2)}
                      </p>
                      <p>
                        <strong>Fee rate:</strong>{" "}
                        {selectedOrder.transactionFeeRate}%
                      </p>
                      <p>
                        <strong>Fee status:</strong> Unbilled
                      </p>
                    </>
                  ) : (
                    <p>
                      <strong>Fee status:</strong> Not recorded yet
                    </p>
                  )
                )}
              </div>
            </div>

            <div className="orders-modal-actions">
              {selectedOrder.status === "Pending" && (
                <>
                  <button
                    className="orders-reject-button"
                    onClick={() => updateStatus(selectedOrder.id, "Rejected")}
                  >
                    <X size={17} /> Reject Order
                  </button>

                  <button
                    className="orders-accept-button"
                    onClick={() => updateStatus(selectedOrder.id, "Confirmed")}
                  >
                    <Check size={17} /> Accept Order
                  </button>
                </>
              )}

              {selectedOrder.status === "Confirmed" && (
                <button
                  className="orders-accept-button"
                  onClick={() => updateStatus(selectedOrder.id, "Preparing")}
                >
                  <ChefHat size={17} /> Start Preparing
                </button>
              )}

              {selectedOrder.status === "Preparing" && (
                <button
                  className="orders-accept-button"
                  onClick={() => updateStatus(selectedOrder.id, "Ready")}
                >
                  <PackageCheck size={17} /> Mark as Ready
                </button>
              )}

              {selectedOrder.status === "Ready" && (
                <div className="orders-delivery-note">
                  <Truck size={17} />
                  Ready for rider pickup. Delivery tracking will be managed
                  through Delivery & Riders.
                </div>
              )}

              {selectedOrder.status === "Out for Delivery" && (
                <div className="orders-delivery-note">
                  <Truck size={17} />
                  The rider is delivering this order. Merchant confirmation
                  will become available after the rider marks it Delivered.
                </div>
              )}

              {selectedOrder.status === "Delivered" && (
                <>
                  <div className="orders-delivery-note">
                    <Truck size={17} />
                    Rider marked this order as delivered. Please confirm
                    completion to record the FoodHub transaction fee.
                  </div>

                  <button
                    className="orders-accept-button"
                    onClick={() => updateStatus(selectedOrder.id, "Completed")}
                  >
                    <Check size={17} /> Confirm Completion & Record Fee
                  </button>
                </>
              )}

              {selectedOrder.status === "Completed" &&
                selectedOrder.isCustomerOrder &&
                !selectedOrder.feeRecorded &&
                selectedOrder.merchantEmail && (
                  <button
                    className="orders-accept-button"
                    onClick={() => updateStatus(selectedOrder.id, "Completed")}
                  >
                    <Check size={17} /> Record Missing FoodHub Fee
                  </button>
                )}

              {selectedOrder.status === "Completed" &&
                selectedOrder.isCustomerOrder &&
                !selectedOrder.feeRecorded &&
                !selectedOrder.merchantEmail && (
                  <p className="orders-final-status">
                    This order has no merchant email. The FoodHub fee cannot
                    be recorded until the original order contains that email.
                  </p>
                )}

              {(selectedOrder.status === "Completed" ||
                selectedOrder.status === "Rejected") && (
                <p className="orders-final-status">
                  This order is already {selectedOrder.status.toLowerCase()}.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {apiError ? <p className="orders-demo-notice" role="alert">{apiError}</p> : DEMO_MODE ? (
        <p className="orders-demo-notice">Customer and merchant orders share browser storage in this development demo.</p>
      ) : (
        <p className="orders-demo-notice">Orders and delivery updates sync with FoodHub. An active billing period is required before you can confirm completion.</p>
      )}
    </div>
  );
}

export default Orders;
