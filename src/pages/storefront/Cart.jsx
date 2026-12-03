
import { Minus, Plus, Trash2, ShoppingBag, X } from "lucide-react";
import "./Cart.css";

function Cart({ cart, onClose, onIncrease, onDecrease, onRemove, onCheckout }) {
  const subtotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const itemCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const formatPrice = (amount) =>
    `₱${amount.toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="cart-overlay" onClick={onClose}>
      <div className="cart-panel" onClick={(event) => event.stopPropagation()}>
        <div className="cart-header">
          <div>
            <h2>Your Cart</h2>
            <p>{itemCount} item(s) in your cart</p>
          </div>

          <button className="cart-close" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="cart-empty">
            <ShoppingBag size={55} />
            <h3>Your cart is empty</h3>
            <p>Add delicious meals from our menu to get started.</p>
            <button onClick={onClose}>Browse Menu</button>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {cart.map((item) => (
                <div className="cart-item" key={item.id}>
                  <div className="cart-item-image">
                    {item.image || item.emoji || "🍽️"}
                  </div>

                  <div className="cart-item-details">
                    <h3>{item.name}</h3>
                    <p>{formatPrice(item.price)}</p>

                    <div className="cart-quantity">
                      <button onClick={() => onDecrease(item.id)}>
                        <Minus size={15} />
                      </button>

                      <span>{item.quantity}</span>

                      <button onClick={() => onIncrease(item.id)}>
                        <Plus size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="cart-item-actions">
                    <strong>
                      {formatPrice(item.price * item.quantity)}
                    </strong>

                    <button
                      className="cart-remove"
                      onClick={() => onRemove(item.id)}
                      title="Remove item"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-summary">
              <div className="cart-summary-row">
                <span>Subtotal</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>

              <div className="cart-summary-row">
                <span>Delivery fee</span>
                <span>Calculated at checkout</span>
              </div>

              <div className="cart-total">
                <span>Estimated total</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>

              <button className="cart-checkout" onClick={onCheckout}>
                Proceed to Checkout
              </button>

              <p className="cart-note">
                Delivery fee will be added after your delivery details are entered.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Cart;
