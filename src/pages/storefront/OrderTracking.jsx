
import {
  CheckCircle,
  Clock,
  ChefHat,
  Package,
  Bike,
  MapPin,
  Phone,
  ShoppingBag
} from "lucide-react";

import "./OrderTracking.css";

const trackingSteps = [
  {
    title: "Order Placed",
    description: "Your order has been submitted.",
    icon: ShoppingBag
  },
  {
    title: "Confirmed",
    description: "The restaurant has accepted your order.",
    icon: CheckCircle
  },
  {
    title: "Preparing",
    description: "Your food is being prepared.",
    icon: ChefHat
  },
  {
    title: "Ready for Pickup",
    description: "Your order is ready for the rider.",
    icon: Package
  },
  {
    title: "Out for Delivery",
    description: "Your rider is on the way.",
    icon: Bike
  },
  {
    title: "Delivered",
    description: "Enjoy your delicious meal!",
    icon: CheckCircle
  }
];

export default function OrderTracking({ order, onBackToStore }) {
  if (!order) {
    return (
      <div className="tracking-page">
        <div className="tracking-empty">
          <Package size={48} />
          <h2>No order to track</h2>
          <p>Please place an order first.</p>
          <button onClick={onBackToStore}>
            Back to Store
          </button>
        </div>
      </div>
    );
  }

  const currentStatus = order.status || "Pending Confirmation";

  const statusMap = {
    "Pending Confirmation": 0,
    "Confirmed": 1,
    "Preparing": 2,
    "Ready for Pickup": 3,
    "Out for Delivery": 4,
    "Delivered": 5,
    "Completed": 5
  };

  const currentStep = statusMap[currentStatus] ?? 0;

  return (
    <div className="tracking-page">
      <div className="tracking-container">

        <button
          className="tracking-back-button"
          onClick={onBackToStore}
        >
          ← Back to Store
        </button>

        <div className="tracking-heading">
          <span>FOODHUB ORDER TRACKING</span>
          <h1>Track Your Order</h1>
          <p>Follow your order from preparation to delivery.</p>
        </div>

        <div className="tracking-order-card">
          <div>
            <span className="tracking-label">ORDER NUMBER</span>
            <h2>{order.orderNumber}</h2>
          </div>

          <span className="tracking-current-status">
            {currentStatus}
          </span>
        </div>

        <div className="tracking-progress-card">
          <h3>Order Progress</h3>

          <div className="tracking-timeline">
            {trackingSteps.map((step, index) => {
              const StepIcon = step.icon;
              const isCompleted = index < currentStep;
              const isCurrent = index === currentStep;

              return (
                <div
                  className={`tracking-step ${
                    isCompleted ? "completed" : ""
                  } ${isCurrent ? "current" : ""}`}
                  key={step.title}
                >
                  <div className="tracking-step-icon">
                    <StepIcon size={20} />
                  </div>

                  <div className="tracking-step-content">
                    <h4>{step.title}</h4>
                    <p>{step.description}</p>

                    {isCurrent && (
                      <span className="tracking-current-label">
                        Current Status
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="tracking-details-card">
          <h3>Delivery Information</h3>

          <div className="tracking-detail-row">
            <MapPin size={19} />
            <div>
              <strong>Delivery Address</strong>
              <p>{order.customer?.address || "No address provided"}</p>
            </div>
          </div>

          {order.customer?.landmark && (
            <div className="tracking-detail-row">
              <MapPin size={19} />
              <div>
                <strong>Landmark</strong>
                <p>{order.customer.landmark}</p>
              </div>
            </div>
          )}

          {Number.isFinite(Number(order.customer?.latitude)) &&
            Number.isFinite(Number(order.customer?.longitude)) && (
              <div className="tracking-detail-row">
                <MapPin size={19} />
                <div>
                  <strong>Map pin</strong>
                  <p>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${order.customer.latitude},${order.customer.longitude}`)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open delivery location
                    </a>
                  </p>
                </div>
              </div>
            )}

          <div className="tracking-detail-row">
            <Phone size={19} />
            <div>
              <strong>Customer Phone</strong>
              <p>{order.customer?.phone || "Not provided"}</p>
            </div>
          </div>
        </div>

        <div className="tracking-details-card">
          <h3>Order Summary</h3>

          {order.items?.map((item) => (
            <div className="tracking-item" key={item.id}>
              <span>
                {item.quantity} × {item.name}
              </span>
              <strong>
                ₱{(item.price * item.quantity).toFixed(2)}
              </strong>
            </div>
          ))}

          <div className="tracking-total">
            <span>Food Subtotal</span>
            <strong>₱{Number(order.subtotal || 0).toFixed(2)}</strong>
          </div>

          <div className="tracking-payment">
            Payment Method: <strong>{order.paymentMethod}</strong>
          </div>
        </div>

        <div className="tracking-notice">
          <Clock size={20} />
          <p>
            Order tracking is currently a demonstration.
            Real-time restaurant and rider updates will be connected
            when we build the FoodHub backend.
          </p>
        </div>

      </div>
    </div>
  );
}
