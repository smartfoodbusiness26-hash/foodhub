
import { useState, useEffect, useRef } from "react";
import {
  Search,
  ShoppingCart,
  MapPin,
  Clock,
  Star,
  Plus,
  Utensils,
  ClipboardList
} from "lucide-react";

import Cart from "./Cart";
import Checkout from "./Checkout";
import OrderConfirmation from "./OrderConfirmation";
import OrderTracking from "./OrderTracking";
import OrderHistory from "./OrderHistory";
import { sampleOrders } from "./orderHistoryData";
import "./Home.css";

const STORAGE_KEY = "foodhub_customer_orders";
const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";
const STORE_SLUG = import.meta.env.VITE_FOODHUB_STORE_SLUG || "the-hungry-fork";

// Current demo merchant account for The Hungry Fork.
const MERCHANT_EMAIL = "merchant@foodhub.com";

const products = [
  {
    id: 1,
    name: "Classic Chicken Burger",
    category: "Burgers",
    price: 150,
    description: "Juicy chicken patty with fresh lettuce and special sauce.",
    image: "🍔",
    popular: true
  },
  {
    id: 2,
    name: "Beef Burger",
    category: "Burgers",
    price: 180,
    description: "Grilled beef patty with cheese and fresh vegetables.",
    image: "🍔",
    popular: true
  },
  {
    id: 3,
    name: "Chicken Rice Meal",
    category: "Rice Meals",
    price: 220,
    description: "Savory chicken served with freshly cooked rice.",
    image: "🍗",
    popular: false
  },
  {
    id: 4,
    name: "Pork Sisig",
    category: "Rice Meals",
    price: 190,
    description: "Filipino-style sizzling pork sisig.",
    image: "🥘",
    popular: true
  },
  {
    id: 5,
    name: "French Fries",
    category: "Snacks",
    price: 100,
    description: "Golden and crispy potato fries.",
    image: "🍟",
    popular: false
  },
  {
    id: 6,
    name: "Iced Tea",
    category: "Drinks",
    price: 50,
    description: "Refreshing chilled iced tea.",
    image: "🥤",
    popular: false
  }
];

function loadSavedOrders() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved !== null) {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    }

    // Initialize demonstration history only on first use.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleOrders));
    return sampleOrders;
  } catch (error) {
    console.error("Could not load customer orders:", error);
    return [];
  }
}

export default function Home() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [selectedHistoryOrder, setSelectedHistoryOrder] = useState(null);

  const [isTrackingOpen, setIsTrackingOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [menuProducts, setMenuProducts] = useState(() => DEMO_MODE ? products : []);
  const [storeName, setStoreName] = useState("The Hungry Fork");
  const [menuError, setMenuError] = useState("");
  const [customerOrders, setCustomerOrders] = useState(() => DEMO_MODE ? loadSavedOrders() : []);
  const pendingOrderKey = useRef(null);

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    let cancelled = false;
    Promise.all([
      fetch(`/api/stores/${encodeURIComponent(STORE_SLUG)}/menu`).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Store menu is unavailable.");
        return result;
      }),
      fetch("/api/customer/orders", { credentials: "same-origin" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Order history could not be loaded.");
        return result.orders;
      }),
    ]).then(([menu, orders]) => {
      if (cancelled) return;
      setStoreName(menu.store.name);
      setMenuProducts(menu.products.map((product) => ({
        id: product.id,
        name: product.name,
        category: product.category,
        price: product.price_minor / 100,
        description: product.description || "",
        image: "🍽️",
        popular: false,
      })));
      setCustomerOrders(orders);
    }).catch((error) => {
      if (!cancelled) setMenuError(error.message);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    const refreshOrders = async () => {
      try {
        const response = await fetch("/api/customer/orders", { credentials: "same-origin" });
        if (!response.ok) return;
        const result = await response.json();
        setCustomerOrders(result.orders);
        setConfirmedOrder((current) => current ? result.orders.find((order) => order.id === current.id) || current : current);
        setSelectedHistoryOrder((current) => current ? result.orders.find((order) => order.id === current.id) || current : current);
      } catch {
        // The current screen remains usable while a temporary network error is resolved.
      }
    };
    const interval = window.setInterval(refreshOrders, 20000);
    return () => window.clearInterval(interval);
  }, []);

  // Save order history whenever it changes.
  useEffect(() => {
    if (!DEMO_MODE) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(customerOrders)
      );
    } catch (error) {
      console.error("Could not save customer orders:", error);
    }
  }, [customerOrders]);

  const categories = ["All", ...new Set(menuProducts.map((product) => product.category).filter(Boolean))];
  const filteredProducts = menuProducts.filter((product) => {
    const matchesCategory =
      activeCategory === "All" ||
      product.category === activeCategory;

    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  const addToCart = (product) => {
    setCart((currentCart) => {
      const existing = currentCart.find(
        (item) => item.id === product.id
      );

      if (existing) {
        return currentCart.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...currentCart, { ...product, quantity: 1 }];
    });
  };

  const increaseQuantity = (id) => {
    setCart((currentCart) =>
      currentCart.map((item) =>
        item.id === id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  };

  const decreaseQuantity = (id) => {
    setCart((currentCart) =>
      currentCart
        .map((item) =>
          item.id === id
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id) => {
    setCart((currentCart) =>
      currentCart.filter((item) => item.id !== id)
    );
  };

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const openCheckout = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  const handlePlaceOrder = async (orderDetails) => {
    if (!DEMO_MODE) {
      pendingOrderKey.current ||= crypto.randomUUID();
      const response = await fetch(`/api/stores/${encodeURIComponent(STORE_SLUG)}/orders`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json", "idempotency-key": pendingOrderKey.current },
        body: JSON.stringify({
          customer: orderDetails.customer,
          paymentMethod: orderDetails.paymentMethod,
          items: orderDetails.items.map((item) => ({ productId: String(item.id), quantity: item.quantity })),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We could not place your order.");
      pendingOrderKey.current = null;
      const order = result.order;
      setCustomerOrders((current) => [order, ...current.filter((item) => item.id !== order.id)]);
      setConfirmedOrder(order);
      setSelectedHistoryOrder(null);
      setCart([]);
      setIsCheckoutOpen(false);
      setIsTrackingOpen(false);
      setIsHistoryOpen(false);
      return;
    }

    const now = new Date();

    const datePart =
      now.getFullYear() +
      String(now.getMonth() + 1).padStart(2, "0") +
      String(now.getDate()).padStart(2, "0");

    const referencePart = String(Date.now()).slice(-5);

    const newOrder = {
      ...orderDetails,
      id: Date.now(),
      orderNumber: `FH-${datePart}-${referencePart}`,

      // Merchant ownership is saved with the order.
      merchantEmail: MERCHANT_EMAIL,

      status: "Pending Confirmation",
      restaurant: storeName,
      date: now.toLocaleString("en-PH", {
        dateStyle: "long",
        timeStyle: "short"
      }),
      createdAt: now.toISOString(),
      items: orderDetails.items || cart.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity
      })),
      total: Number(
        orderDetails.total ??
        orderDetails.subtotal ??
        cart.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        )
      )
    };

    setCustomerOrders((currentOrders) => [
      newOrder,
      ...currentOrders
    ]);

    setConfirmedOrder(newOrder);
    setSelectedHistoryOrder(null);
    setCart([]);
    setIsCheckoutOpen(false);
    setIsTrackingOpen(false);
    setIsHistoryOpen(false);
  };

  const normalizeHistoryOrder = (historyOrder) => {
    const items = historyOrder.items.map((item, index) => {
      const product = products.find(
        (product) => product.name === item.name
      );

      return {
        id: item.id || product?.id || index + 1,
        name: item.name,
        price: Number(item.price ?? product?.price ?? 0),
        quantity: item.quantity
      };
    });

    return {
      ...historyOrder,
      orderNumber: historyOrder.orderNumber,
      status: historyOrder.status,
        restaurant: historyOrder.restaurant || storeName,
      customer: historyOrder.customer || {
        fullName: "Demo Customer",
        phone: "Not available",
        address: "Sample delivery address, Labason",
        landmark: "",
        instructions: ""
      },
      paymentMethod: historyOrder.paymentMethod,
      items,
      subtotal: Number(
        historyOrder.total ?? historyOrder.subtotal ?? 0
      ),
      createdAt: historyOrder.createdAt || historyOrder.date
    };
  };

  const handleViewHistoryOrder = (historyOrder) => {
    setSelectedHistoryOrder(
      normalizeHistoryOrder(historyOrder)
    );
    setIsHistoryOpen(false);
    setIsTrackingOpen(false);
  };

  const handleTrackHistoryOrder = (historyOrder) => {
    setSelectedHistoryOrder(
      normalizeHistoryOrder(historyOrder)
    );
    setIsHistoryOpen(false);
    setIsTrackingOpen(true);
  };

  const returnToHistory = () => {
    setSelectedHistoryOrder(null);
    setIsTrackingOpen(false);
    setIsHistoryOpen(true);
  };

  const returnToStore = () => {
    setConfirmedOrder(null);
    setSelectedHistoryOrder(null);
    setIsCheckoutOpen(false);
    setIsCartOpen(false);
    setIsTrackingOpen(false);
    setIsHistoryOpen(false);
  };

  if (isTrackingOpen) {
    return (
      <OrderTracking
        order={selectedHistoryOrder || confirmedOrder}
        onBackToStore={() => {
          if (selectedHistoryOrder) {
            returnToHistory();
          } else {
            setIsTrackingOpen(false);
          }
        }}
      />
    );
  }

  if (selectedHistoryOrder) {
    return (
      <OrderConfirmation
        order={selectedHistoryOrder}
        onBackToStore={returnToHistory}
        onTrackOrder={() => setIsTrackingOpen(true)}
      />
    );
  }

  if (isHistoryOpen) {
    return (
      <OrderHistory
        orders={customerOrders}
        onBackToStore={returnToStore}
        onViewOrder={handleViewHistoryOrder}
        onTrackOrder={handleTrackHistoryOrder}
      />
    );
  }

  if (confirmedOrder) {
    return (
      <OrderConfirmation
        order={confirmedOrder}
        onBackToStore={returnToStore}
        onTrackOrder={() => setIsTrackingOpen(true)}
      />
    );
  }

  if (isCheckoutOpen) {
    return (
      <Checkout
        cart={cart}
        requiresLocation={!DEMO_MODE}
        allowGcash={DEMO_MODE}
        onBack={() => setIsCheckoutOpen(false)}
        onPlaceOrder={handlePlaceOrder}
      />
    );
  }

  return (
    <div className="storefront">
      <header className="store-header">
        <div className="store-header-inner">
          <div className="store-brand">
            <div className="store-brand-icon">
              <Utensils size={23} />
            </div>

            <div>
              <h1>FoodHub</h1>
              <span>Good food, delivered with care</span>
            </div>
          </div>

          <div className="store-header-actions">
            <button
              className="store-history-button"
              onClick={() => setIsHistoryOpen(true)}
            >
              <ClipboardList size={19} />
              <span>My Orders</span>
            </button>

            <button
              className="store-cart-button"
              onClick={() => setIsCartOpen(true)}
            >
              <ShoppingCart size={20} />
              <span>Cart</span>

              {cartCount > 0 && (
                <span className="cart-count">{cartCount}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="store-main">
        <section className="restaurant-banner">
          <div className="restaurant-banner-content">
            <span className="restaurant-tag">WELCOME TO</span>
            <h2>{storeName}</h2>
            <p>
              Delicious meals prepared fresh and served with love.
            </p>

            <div className="restaurant-info">
              <span><Star size={16} /> 4.8</span>
              <span><Clock size={16} /> 25–40 min</span>
              <span><MapPin size={16} /> Labason</span>
            </div>
          </div>

          <div className="restaurant-banner-emoji">🍽️</div>
        </section>

        <section className="store-search-section">
          <div className="store-search">
            <Search size={20} />
            <input
              type="text"
              placeholder="Search for your favorite food..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </section>

        <section className="store-section">
          {menuError && <div className="empty-menu" role="alert"><h3>Store is unavailable</h3><p>{menuError}</p></div>}
          <div className="store-section-heading">
            <div>
              <h2>Food Categories</h2>
              <p>What are you craving today?</p>
            </div>
          </div>

          <div className="category-list">
            {categories.map((category) => (
              <button
                key={category}
                className={
                  activeCategory === category
                    ? "category-button active"
                    : "category-button"
                }
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
        </section>

        <section className="store-section">
          <div className="store-section-heading">
            <div>
              <h2>Our Menu</h2>
              <p>Freshly prepared favorites</p>
            </div>

            <span className="menu-count">
              {filteredProducts.length} items
            </span>
          </div>

          <div className="product-grid">
            {filteredProducts.map((product) => (
              <article className="food-card" key={product.id}>
                <div className="food-image">
                  <span>{product.image}</span>

                  {product.popular && (
                    <span className="popular-label">Popular</span>
                  )}
                </div>

                <div className="food-details">
                  <span className="food-category">
                    {product.category}
                  </span>

                  <h3>{product.name}</h3>
                  <p>{product.description}</p>

                  <div className="food-card-footer">
                    <strong>₱{product.price.toFixed(2)}</strong>

                    <button
                      className="add-food-button"
                      onClick={() => addToCart(product)}
                      aria-label={`Add ${product.name} to cart`}
                    >
                      <Plus size={19} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {filteredProducts.length === 0 && (
            <div className="empty-menu">
              <span>🍽️</span>
              <h3>No food found</h3>
              <p>Try another search or food category.</p>
            </div>
          )}
        </section>

        <footer className="store-footer">
          <h3>FoodHub</h3>
          <p>Powered by FoodHub restaurant ordering platform.</p>
        </footer>
      </main>

      {isCartOpen && (
        <Cart
          cart={cart}
          onClose={() => setIsCartOpen(false)}
          onIncrease={increaseQuantity}
          onDecrease={decreaseQuantity}
          onRemove={removeFromCart}
          onCheckout={openCheckout}
        />
      )}
    </div>
  );
}
