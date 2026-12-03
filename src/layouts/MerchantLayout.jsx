
import { useState } from "react";
import {
  LayoutDashboard,
  ShoppingBag,
  Utensils,
  Store,
  Bike,
  CreditCard,
  UserRound,
  Menu,
  X,
  Bell,
  ChevronRight,
} from "lucide-react";

import "./MerchantLayout.css";

import Dashboard from "../pages/merchant/Dashboard";
import Orders from "../pages/merchant/Orders";
import MenuManagement from "../pages/merchant/MenuManagement";
import StoreSettings from "../pages/merchant/StoreSettings";
import DeliveryRiders from "../pages/merchant/DeliveryRiders";
import SubscriptionBilling from "../pages/merchant/SubscriptionBilling";
import AccountSettings from "../pages/merchant/AccountSettings";

const merchantNavigation = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Orders", icon: ShoppingBag },
  { name: "Menu Management", icon: Utensils },
  { name: "Store Settings", icon: Store },
  { name: "Delivery & Riders", icon: Bike },
  { name: "Subscription & Billing", icon: CreditCard },
  { name: "Account Settings", icon: UserRound },
];

function MerchantLayout({ onBack, merchantEmail }) {
  const [active, setActive] = useState("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);

  const isDemoMerchant = merchantEmail === "merchant@foodhub.com";

  const merchantName = isDemoMerchant
    ? "Restaurant Owner"
    : "Merchant Owner";

  const restaurantName = isDemoMerchant
    ? "My Restaurant"
    : "Merchant Restaurant";

  function navigateTo(page) {
    setActive(page);
    setMobileOpen(false);
  }

  function renderMerchantPage() {
    switch (active) {
      case "Dashboard":
        return <Dashboard onNavigate={navigateTo} />;

      case "Orders":
        return <Orders />;

      case "Menu Management":
        return <MenuManagement />;

      case "Store Settings":
        return <StoreSettings />;

      case "Delivery & Riders":
        return <DeliveryRiders />;

      case "Subscription & Billing":
        return (
          <SubscriptionBilling merchantEmail={merchantEmail} />
        );

      case "Account Settings":
        return <AccountSettings />;

      default:
        return (
          <div className="merchant-placeholder">
            <h2>{active}</h2>
            <p>This section will be developed next.</p>
          </div>
        );
    }
  }

  return (
    <div className="merchant-layout">
      {mobileOpen && (
        <div
          className="merchant-overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`merchant-sidebar ${
          mobileOpen ? "merchant-sidebar-open" : ""
        }`}
      >
        <div className="merchant-brand">
          <div className="merchant-brand-icon">F</div>

          <div>
            <h2>FoodHub</h2>
            <span>MERCHANT PORTAL</span>
          </div>

          <button
            className="merchant-mobile-close"
            onClick={() => setMobileOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="merchant-store-card">
          <div className="merchant-store-avatar">
            {restaurantName.charAt(0)}
          </div>

          <div>
            <strong>{restaurantName}</strong>
            <span>{merchantEmail || "Merchant Account"}</span>
          </div>
        </div>

        <div className="merchant-sidebar-label">
          RESTAURANT MANAGEMENT
        </div>

        <nav className="merchant-navigation">
          {merchantNavigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`merchant-nav-item ${
                  active === item.name ? "active" : ""
                }`}
                onClick={() => navigateTo(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="merchant-sidebar-footer">
          <div className="merchant-user-avatar">
            {merchantName.charAt(0)}
          </div>

          <div>
            <strong>{merchantName}</strong>
            <span>Merchant</span>
          </div>
        </div>
      </aside>

      <main className="merchant-main">
        <header className="merchant-topbar">
          <div className="merchant-topbar-left">
            <button
              className="merchant-mobile-menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={22} />
            </button>

            <div>
              <h1>{active}</h1>
              <p>FoodHub Restaurant Management</p>
            </div>
          </div>

          <div className="merchant-topbar-right">
            <button
              className="merchant-back-button"
              onClick={onBack}
            >
              Back to Admin
            </button>

            <button
              className="merchant-notification-button"
              title="Notifications"
            >
              <Bell size={20} />
              <span />
            </button>

            <div className="merchant-profile">
              <div className="merchant-user-avatar">
                {merchantName.charAt(0)}
              </div>

              <div>
                <strong>{merchantName}</strong>
                <span>{merchantEmail || "Merchant Account"}</span>
              </div>

              <ChevronRight size={16} />
            </div>
          </div>
        </header>

        <div className="merchant-content">
          {renderMerchantPage()}
        </div>
      </main>
    </div>
  );
}

export default MerchantLayout;
