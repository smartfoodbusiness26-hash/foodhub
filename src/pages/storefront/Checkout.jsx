
import { useState } from "react";
import {
  MapPin,
  User,
  Phone,
  Wallet,
  Banknote,
  ArrowLeft,
  ShoppingBag
} from "lucide-react";
import "./Checkout.css";

export default function Checkout({
  cart,
  onBack,
  onPlaceOrder,
  requiresLocation = false,
  allowGcash = true,
}) {
  const [customer, setCustomer] = useState({
    fullName: "",
    phone: "",
    address: "",
    landmark: "",
    instructions: "",
    latitude: "",
    longitude: "",
  });

  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const subtotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const formatPrice = (amount) =>
    `₱${amount.toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;

  const handleChange = (event) => {
    const { name, value } = event.target;

    setCustomer((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (cart.length === 0) {
      alert("Your cart is empty.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    try {
      await onPlaceOrder({ customer, paymentMethod, items: cart, subtotal });
    } catch (error) {
      setSubmitError(error.message || "We could not place your order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setSubmitError("Location is not available in this browser. Enter your coordinates below.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setCustomer((previous) => ({
        ...previous,
        latitude: coords.latitude.toFixed(6),
        longitude: coords.longitude.toFixed(6),
      })),
      () => setSubmitError("Location access failed. Allow location access or enter your coordinates manually."),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  return (
    <div className="checkout-page">
      <div className="checkout-container">

        <button className="checkout-back" onClick={onBack}>
          <ArrowLeft size={18} />
          Back to Cart
        </button>

        <div className="checkout-heading">
          <h1>Checkout</h1>
          <p>Complete your delivery information and place your order.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="checkout-grid">

            <div className="checkout-main">

              <section className="checkout-card">
                <div className="checkout-card-heading">
                  <User size={21} />
                  <h2>Customer Information</h2>
                </div>

                <div className="checkout-field">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    name="fullName"
                    placeholder="Enter your full name"
                    value={customer.fullName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label>Mobile Number *</label>
                  <input
                    type="tel"
                    name="phone"
                    placeholder="09XXXXXXXXX"
                    value={customer.phone}
                    onChange={handleChange}
                    pattern="09[0-9]{9}"
                    title="Enter an 11-digit Philippine mobile number starting with 09."
                    required
                  />
                </div>
              </section>

              <section className="checkout-card">
                <div className="checkout-card-heading">
                  <MapPin size={21} />
                  <h2>Delivery Address</h2>
                </div>

                <div className="checkout-field">
                  <label>Complete Address *</label>
                  <textarea
                    name="address"
                    placeholder="House number, street, barangay, municipality"
                    value={customer.address}
                    onChange={handleChange}
                    rows={3}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label>Landmark</label>
                  <input
                    type="text"
                    name="landmark"
                    placeholder="Nearby landmark (optional)"
                    value={customer.landmark}
                    onChange={handleChange}
                  />
                </div>

                <div className="checkout-map-placeholder">
                  <button type="button" onClick={useCurrentLocation}>
                    <MapPin size={18} /> Use my current location
                  </button>
                  <p>Or enter the map coordinates for your delivery address.</p>
                  <div className="checkout-field">
                    <label htmlFor="delivery-latitude">Latitude {requiresLocation ? "*" : ""}</label>
                    <input id="delivery-latitude" type="number" name="latitude" step="any" min="-90" max="90" value={customer.latitude} onChange={handleChange} required={requiresLocation} />
                  </div>
                  <div className="checkout-field">
                    <label htmlFor="delivery-longitude">Longitude {requiresLocation ? "*" : ""}</label>
                    <input id="delivery-longitude" type="number" name="longitude" step="any" min="-180" max="180" value={customer.longitude} onChange={handleChange} required={requiresLocation} />
                  </div>
                </div>

                <div className="checkout-field">
                  <label>Delivery Instructions</label>
                  <textarea
                    name="instructions"
                    placeholder="Additional instructions for the rider (optional)"
                    value={customer.instructions}
                    onChange={handleChange}
                    rows={3}
                  />
                </div>
              </section>

              <section className="checkout-card">
                <div className="checkout-card-heading">
                  <Wallet size={21} />
                  <h2>Payment Method</h2>
                </div>

                <label className={`payment-option ${paymentMethod === "COD" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={paymentMethod === "COD"}
                    onChange={(event) => setPaymentMethod(event.target.value)}
                  />

                  <Banknote size={25} />

                  <div>
                    <strong>Cash on Delivery</strong>
                    <p>Pay the restaurant when your order arrives.</p>
                  </div>
                </label>

                {allowGcash && <label className={`payment-option ${paymentMethod === "GCash" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="GCash"
                    checked={paymentMethod === "GCash"}
                    onChange={(event) => setPaymentMethod(event.target.value)}
                  />

                  <Wallet size={25} />

                  <div>
                    <strong>GCash</strong>
                    <p>Pay directly to the restaurant using GCash.</p>
                  </div>
                </label>}

                {paymentMethod === "GCash" && (
                  <div className="gcash-notice">
                    The restaurant's GCash payment details will be
                    provided when this payment flow is connected.
                    Please do not send payment yet.
                  </div>
                )}
              </section>

            </div>

            <aside className="checkout-summary">
              <div className="checkout-summary-heading">
                <ShoppingBag size={21} />
                <h2>Order Summary</h2>
              </div>

              <p className="checkout-restaurant-name">
                The Hungry Fork
              </p>

              <div className="checkout-order-items">
                {cart.map((item) => (
                  <div className="checkout-order-item" key={item.id}>
                    <div>
                      <strong>{item.name}</strong>
                      <span>Qty: {item.quantity}</span>
                    </div>

                    <strong>
                      {formatPrice(item.price * item.quantity)}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="checkout-price-row">
                <span>Subtotal</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>

              <div className="checkout-price-row">
                <span>Delivery Fee</span>
                <span>To be confirmed</span>
              </div>

              <div className="checkout-total">
                <span>Food Total</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>

              <p className="checkout-fee-note">
                Delivery fee will be confirmed by the restaurant.
                Your final amount will include this fee.
              </p>

              {submitError && <p className="checkout-fee-note" role="alert">{submitError}</p>}
              <button
                type="submit"
                className="place-order-button"
                disabled={cart.length === 0 || submitting}
              >
                {submitting ? "Placing Order…" : "Place Order"}
              </button>

              <p className="checkout-secure-note">
                Your payment goes directly to the restaurant.
              </p>
            </aside>

          </div>
        </form>

      </div>
    </div>
  );
}
