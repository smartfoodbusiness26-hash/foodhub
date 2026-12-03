
import {
  CheckCircle,
  Clock,
  MapPin,
  Phone,
  Receipt,
  ShoppingBag,
  ArrowLeft,
  Truck
} from "lucide-react";

import "./OrderConfirmation.css";

export default function OrderConfirmation({
  order,
  onBackToStore,
  onTrackOrder
}) {
  if (!order) {
    return (
      <div className="confirmation-page">
        <div className="confirmation-container">
          <h2>No order information available.</h2>
          <button
            className="confirmation-back-button"
            onClick={onBackToStore}
          >
            Return to Store
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="confirmation-page">
      <div className="confirmation-container">

        <div className="confirmation-success">
          <CheckCircle size={65} strokeWidth={1.7} />

          <h1>Order Placed Successfully!</h1>

          <p>
            Thank you for ordering from The Hungry Fork.
          </p>

          <span>Your order has been submitted to the restaurant.</span>
        </div>

        <div className="confirmation-card">

          <div className="confirmation-order-number">
            <div>
              <span>YOUR ORDER NUMBER</span>
              <h2>{order.orderNumber}</h2>
            </div>

            <Receipt size={30} />
          </div>

          <div className="confirmation-status">
            <Clock size={23} />

            <div>
              <strong>{order.status || "Pending Confirmation"}</strong>
              <p>
                {order.status === "Confirmed" || order.status === "Preparing"
                  ? "The restaurant has accepted your order and is preparing it."
                  : order.status === "Completed"
                    ? "Your order was delivered and marked complete by the restaurant."
                  : order.status === "Rejected" || order.status === "Cancelled"
                    ? "The restaurant could not accept this order. Contact the restaurant for details."
                    : "The restaurant will review and confirm your order."}
              </p>
            </div>
          </div>

          <div className="confirmation-section">
            <h3>Restaurant</h3>

            <p className="confirmation-restaurant">
              The Hungry Fork
            </p>

            <p>Labason, Zamboanga del Norte</p>
          </div>

          <div className="confirmation-section">
            <h3>Customer Information</h3>

            <div className="confirmation-detail">
              <strong>Customer</strong>
              <span>{order.customer.fullName}</span>
            </div>

            <div className="confirmation-detail">
              <strong><Phone size={14} /> Phone</strong>
              <span>{order.customer.phone}</span>
            </div>

            <div className="confirmation-detail">
              <strong><MapPin size={14} /> Address</strong>
              <span>{order.customer.address}</span>
            </div>

            {order.customer.landmark && (
              <div className="confirmation-detail">
                <strong>Landmark</strong>
                <span>{order.customer.landmark}</span>
              </div>
            )}

            {order.customer.instructions && (
              <div className="confirmation-detail">
                <strong>Instructions</strong>
                <span>{order.customer.instructions}</span>
              </div>
            )}
          </div>

          <div className="confirmation-section">
            <h3>Ordered Items</h3>

            {order.items.map((item) => (
              <div className="confirmation-item" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <span>Quantity: {item.quantity}</span>
                </div>

                <strong>
                  ₱{(item.price * item.quantity).toFixed(2)}
                </strong>
              </div>
            ))}
          </div>

          <div className="confirmation-section">
            <h3>Payment Summary</h3>

            <div className="confirmation-detail">
              <strong>Payment Method</strong>
              <span>{order.paymentMethod}</span>
            </div>

            <div className="confirmation-detail">
              <strong>Food Subtotal</strong>
              <span>₱{order.subtotal.toFixed(2)}</span>
            </div>

            <div className="confirmation-detail">
              <strong>Delivery Fee</strong>
              <span>To be confirmed</span>
            </div>

            <div className="confirmation-total">
              <strong>Food Total</strong>
              <strong>₱{order.subtotal.toFixed(2)}</strong>
            </div>
          </div>

          <div className="confirmation-reminder">
            <ShoppingBag size={21} />

            <p>
              Your order is awaiting restaurant confirmation.
              Please wait for the restaurant to accept it.
            </p>
          </div>

          <button
            className="confirmation-track-button"
            onClick={onTrackOrder}
          >
            <Truck size={19} />
            Track My Order
          </button>

          <button
            className="confirmation-back-button"
            onClick={onBackToStore}
          >
            <ArrowLeft size={18} />
            Back to Store
          </button>

        </div>
      </div>
    </div>
  );
}
