
import {
  ShoppingBag,
  Clock,
  CheckCircle,
  XCircle,
  Eye,
  Truck
} from "lucide-react";

import "./OrderHistory.css";

export const sampleOrders = [
  {
    id: 1,
    orderNumber: "FH-20261124-0001",
    restaurant: "The Hungry Fork",
    date: "November 24, 2026",
    items: [
      { name: "Classic Chicken Burger", quantity: 2 },
      { name: "Beef Burger", quantity: 1 }
    ],
    total: 480,
    paymentMethod: "Cash on Delivery",
    status: "Pending Confirmation"
  },
  {
    id: 2,
    orderNumber: "FH-20261123-0002",
    restaurant: "The Hungry Fork",
    date: "November 23, 2026",
    items: [
      { name: "Chicken Rice Meal", quantity: 1 },
      { name: "Iced Tea", quantity: 2 }
    ],
    total: 320,
    paymentMethod: "GCash",
    status: "Delivered"
  },
  {
    id: 3,
    orderNumber: "FH-20261122-0003",
    restaurant: "The Hungry Fork",
    date: "November 22, 2026",
    items: [
      { name: "Pork Sisig", quantity: 1 },
      { name: "French Fries", quantity: 1 }
    ],
    total: 290,
    paymentMethod: "Cash on Delivery",
    status: "Cancelled"
  }
];

export default function OrderHistory({
  orders = sampleOrders,
  onBackToStore,
  onViewOrder,
  onTrackOrder
}) {
  const getStatusIcon = (status) => {
    if (status === "Delivered" || status === "Completed") return CheckCircle;
    if (status === "Cancelled" || status === "Rejected") return XCircle;
    return Clock;
  };

  const deliveredCount = orders.filter(
    (order) => order.status === "Delivered" || order.status === "Completed"
  ).length;

  const pendingCount = orders.filter(
    (order) =>
      order.status === "Pending Confirmation" ||
      order.status === "Pending"
  ).length;

  return (
    <div className="order-history-page">
      <div className="order-history-container">

        <button
          className="history-back-button"
          onClick={onBackToStore}
        >
          ← Back to Store
        </button>

        <div className="history-heading">
          <span>CUSTOMER ACCOUNT</span>
          <h1>My Orders</h1>
          <p>View and track your previous orders.</p>
        </div>

        <div className="history-summary">
          <div>
            <ShoppingBag size={22} />
            <strong>{orders.length}</strong>
            <span>Total Orders</span>
          </div>

          <div>
            <CheckCircle size={22} />
            <strong>{deliveredCount}</strong>
            <span>Delivered</span>
          </div>

          <div>
            <Clock size={22} />
            <strong>{pendingCount}</strong>
            <span>Pending</span>
          </div>
        </div>

        <div className="history-orders-heading">
          <h2>Order History</h2>
          <span>
            {orders.length} {orders.length === 1 ? "order" : "orders"}
          </span>
        </div>

        <div className="history-orders-list">
          {orders.length === 0 ? (
            <div className="history-empty">
              <ShoppingBag size={42} />
              <h3>No orders yet</h3>
              <p>Your placed orders will appear here.</p>
            </div>
          ) : (
            orders.map((order) => {
              const StatusIcon = getStatusIcon(order.status);

              const orderTotal = Number(
                order.total ?? order.subtotal ?? 0
              );

              return (
                <div
                  className="history-order-card"
                  key={order.id || order.orderNumber}
                >

                  <div className="history-order-top">
                    <div>
                      <span className="history-order-label">
                        ORDER NUMBER
                      </span>
                      <h3>{order.orderNumber}</h3>
                    </div>

                    <span
                      className={`history-status ${
                        order.status === "Delivered"
                          ? "delivered"
                          : order.status === "Cancelled" ||
                            order.status === "Rejected"
                          ? "cancelled"
                          : "pending"
                      }`}
                    >
                      <StatusIcon size={14} />
                      {order.status}
                    </span>
                  </div>

                  <div className="history-restaurant">
                    <ShoppingBag size={18} />
                    <strong>
                      {order.restaurant || "The Hungry Fork"}
                    </strong>
                  </div>

                  <p className="history-date">
                    {order.date ||
                      (order.createdAt
                        ? new Date(order.createdAt).toLocaleString()
                        : "Date unavailable")}
                  </p>

                  <div className="history-items">
                    {order.items?.map((item, index) => (
                      <div key={item.id || index}>
                        <span>
                          {item.quantity} × {item.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="history-order-bottom">
                    <div>
                      <span>Total Amount</span>
                      <strong>₱{orderTotal.toFixed(2)}</strong>
                    </div>

                    <span className="history-payment">
                      {order.paymentMethod}
                    </span>
                  </div>

                  <div className="history-actions">
                    <button
                      className="history-view-button"
                      onClick={() => onViewOrder(order)}
                    >
                      <Eye size={16} />
                      View Order
                    </button>

                    {order.status !== "Cancelled" &&
                      order.status !== "Rejected" && (
                        <button
                          className="history-track-button"
                          onClick={() => onTrackOrder(order)}
                        >
                          <Truck size={16} />
                          Track Order
                        </button>
                      )}
                  </div>

                </div>
              );
            })
          )}
        </div>

        <div className="history-demo-notice">
          Orders are currently stored in this browser during the
          demonstration. Database synchronization will be added later.
        </div>

      </div>
    </div>
  );
}
