
import { useEffect, useMemo, useState } from "react";
import {
  ShoppingBag,
  Clock,
  CheckCircle,
  PhilippinePeso,
  TrendingUp,
  ArrowUpRight,
  Eye,
} from "lucide-react";

import "./Dashboard.css";

const CUSTOMER_ORDERS_KEY = "foodhub_customer_orders";
const SELECTED_ORDER_KEY = "foodhub_selected_order_id";

function loadOrders() {
  try {
    const saved = localStorage.getItem(CUSTOMER_ORDERS_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Unable to load dashboard orders:", error);
    return [];
  }
}

function getOrderStatus(order) {
  return String(order.status || "Pending Confirmation");
}

function getCustomerName(order) {
  if (typeof order.customerName === "string") return order.customerName;
  if (typeof order.customer === "string") return order.customer;

  if (order.customer && typeof order.customer === "object") {
    return order.customer.fullName || order.customer.name || "Customer";
  }

  return "Customer";
}

function getOrderDate(order) {
  const value = order.createdAt || order.date;
  if (!value) return null;

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatCurrency(amount) {
  return Number(amount || 0).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  });
}

function formatOrderTime(order) {
  const date = getOrderDate(order);

  return date
    ? date.toLocaleTimeString("en-PH", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Time unavailable";
}

function getItemCount(order) {
  if (!Array.isArray(order.items)) return "0 items";

  const count = order.items.reduce(
    (total, item) => total + Number(item.quantity || 1),
    0
  );

  return `${count} ${count === 1 ? "item" : "items"}`;
}

function getStatusClass(status) {
  return status.toLowerCase().replace(/\s+/g, "-");
}

function Dashboard({ onNavigate }) {
  const [orders, setOrders] = useState(loadOrders);

  function navigateTo(page) {
    if (typeof onNavigate === "function") {
      onNavigate(page);
    }
  }

  function openOrder(order) {
    const orderId = order.orderNumber || order.id;

    if (orderId) {
      sessionStorage.setItem(SELECTED_ORDER_KEY, String(orderId));
    }

    navigateTo("Orders");
  }

  useEffect(() => {
    function refreshOrders() {
      setOrders(loadOrders());
    }

    window.addEventListener("storage", refreshOrders);
    window.addEventListener("foodhub-orders-updated", refreshOrders);

    return () => {
      window.removeEventListener("storage", refreshOrders);
      window.removeEventListener("foodhub-orders-updated", refreshOrders);
    };
  }, []);

  const today = new Date();

  const todayOrders = useMemo(() => {
    return orders.filter((order) => {
      const orderDate = getOrderDate(order);

      return (
        orderDate &&
        orderDate.getFullYear() === today.getFullYear() &&
        orderDate.getMonth() === today.getMonth() &&
        orderDate.getDate() === today.getDate()
      );
    });
  }, [orders]);

  const validOrders = todayOrders.filter((order) => {
    const status = getOrderStatus(order).toLowerCase();
    return !["cancelled", "canceled", "rejected"].includes(status);
  });

  const todaySales = validOrders.reduce(
    (total, order) => total + Number(order.total || 0),
    0
  );

  const pendingOrders = todayOrders.filter((order) => {
    const status = getOrderStatus(order).toLowerCase();

    return [
      "pending",
      "pending confirmation",
      "confirmed",
      "preparing",
    ].includes(status);
  }).length;

  const completedOrders = todayOrders.filter(
    (order) => getOrderStatus(order).toLowerCase() === "completed"
  ).length;

  const stats = [
    {
      title: "Today's Sales",
      value: formatCurrency(todaySales),
      change: "Based on today's non-cancelled orders",
      icon: PhilippinePeso,
      color: "green",
    },
    {
      title: "Total Orders",
      value: todayOrders.length.toString(),
      change: "Today's orders",
      icon: ShoppingBag,
      color: "blue",
    },
    {
      title: "Pending Orders",
      value: pendingOrders.toString(),
      change: "Needs your attention",
      icon: Clock,
      color: "orange",
    },
    {
      title: "Completed Orders",
      value: completedOrders.toString(),
      change: "Merchant-confirmed completed orders",
      icon: CheckCircle,
      color: "purple",
    },
  ];

  const recentOrders = [...orders]
    .sort((a, b) => {
      const dateA = getOrderDate(a)?.getTime() || 0;
      const dateB = getOrderDate(b)?.getTime() || 0;
      return dateB - dateA;
    })
    .slice(0, 5);

  return (
    <div className="merchant-dashboard">
      <div className="merchant-welcome">
        <div>
          <h2>Welcome back, Restaurant Owner!</h2>
          <p>Here's what's happening with your restaurant today.</p>
        </div>

        <div className="merchant-date">
          {today.toLocaleDateString("en-PH", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </div>
      </div>

      <div className="merchant-stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="merchant-stat-card" key={stat.title}>
              <div className={`merchant-stat-icon ${stat.color}`}>
                <Icon size={22} />
              </div>

              <div className="merchant-stat-info">
                <span>{stat.title}</span>
                <h3>{stat.value}</h3>
                <small>{stat.change}</small>
              </div>
            </div>
          );
        })}
      </div>

      <div className="merchant-dashboard-grid">
        <section className="merchant-panel merchant-sales-panel">
          <div className="merchant-panel-header">
            <div>
              <h3>Sales Overview</h3>
              <p>Your restaurant's sales performance</p>
            </div>

            <span className="merchant-period-label">Today</span>
          </div>

          <div className="merchant-sales-total">
            <h2>{formatCurrency(todaySales)}</h2>
            <span>
              <TrendingUp size={15} />
              Today's sales
            </span>
          </div>

          <div className="merchant-sales-chart">
            <p>
              Your live sales total is calculated from orders saved
              today. Weekly chart reporting will be connected later.
            </p>
          </div>
        </section>

        <section className="merchant-panel merchant-quick-panel">
          <div className="merchant-panel-header">
            <div>
              <h3>Quick Actions</h3>
              <p>Manage your restaurant</p>
            </div>
          </div>

          <button
            type="button"
            className="merchant-quick-action"
            onClick={() => navigateTo("Orders")}
          >
            <span className="merchant-quick-icon orange">
              <ShoppingBag size={19} />
            </span>
            <span>
              <strong>View Orders</strong>
              <small>Check incoming orders</small>
            </span>
            <ArrowUpRight size={18} />
          </button>

          <button
            type="button"
            className="merchant-quick-action"
            onClick={() => navigateTo("Sales Reports")}
          >
            <span className="merchant-quick-icon green">
              <TrendingUp size={19} />
            </span>
            <span>
              <strong>Sales Reports</strong>
              <small>Review your performance</small>
            </span>
            <ArrowUpRight size={18} />
          </button>

          <button
            type="button"
            className="merchant-quick-action"
            onClick={() => navigateTo("Menu Management")}
          >
            <span className="merchant-quick-icon blue">
              <ShoppingBag size={19} />
            </span>
            <span>
              <strong>Manage Menu</strong>
              <small>Update food and prices</small>
            </span>
            <ArrowUpRight size={18} />
          </button>
        </section>
      </div>

      <section className="merchant-panel merchant-orders-panel">
        <div className="merchant-panel-header">
          <div>
            <h3>Recent Orders</h3>
            <p>Latest customer orders from your restaurant</p>
          </div>

          <button
            type="button"
            className="merchant-view-all"
            onClick={() => navigateTo("Orders")}
          >
            View All Orders <ArrowUpRight size={16} />
          </button>
        </div>

        <div className="merchant-table-wrapper">
          <table className="merchant-orders-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Time</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {recentOrders.map((order, index) => {
                const status = getOrderStatus(order);

                return (
                  <tr key={order.id || order.orderNumber || index}>
                    <td>
                      <strong>
                        {order.orderNumber || `Order ${order.id || ""}`}
                      </strong>
                    </td>

                    <td>{getCustomerName(order)}</td>
                    <td>{getItemCount(order)}</td>

                    <td>
                      <strong>{formatCurrency(order.total)}</strong>
                    </td>

                    <td>
                      <span
                        className={`merchant-order-status ${getStatusClass(status)}`}
                      >
                        {status}
                      </span>
                    </td>

                    <td>{formatOrderTime(order)}</td>

                    <td>
                      <button
                        type="button"
                        className="merchant-order-view"
                        title="View order details"
                        aria-label="View order details"
                        onClick={() => openOrder(order)}
                      >
                        <Eye size={17} />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {recentOrders.length === 0 && (
                <tr>
                  <td colSpan="7" className="merchant-no-orders">
                    No customer orders yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="merchant-demo-notice">
        Dashboard order data is synchronized with customer orders
        stored in this browser. Backend reporting will be connected
        later.
      </p>
    </div>
  );
}

export default Dashboard;
