
import { useState } from "react";
import {
  LayoutDashboard,
  Bike,
  History,
  UserRound,
  Menu,
  X,
  Bell,
  LogOut,
} from "lucide-react";

import "./RiderLayout.css";

import Dashboard from "../pages/rider/Dashboard";
import MyDeliveries from "../pages/rider/MyDeliveries";
import DeliveryHistory from "../pages/rider/DeliveryHistory";
import MyAccount from "../pages/rider/MyAccount";

function RiderLayout({ onBack, riderName, isAdmin = false }) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const displayName = riderName || "Delivery Rider";
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "My Deliveries", icon: Bike },
    { name: "Delivery History", icon: History },
    { name: "My Account", icon: UserRound },
  ];

  const renderRiderPage = () => {
    switch (activePage) {
      case "Dashboard":
        return <Dashboard />;

      case "My Deliveries":
        return <MyDeliveries />;

      case "Delivery History":
        return <DeliveryHistory />;

      case "My Account":
        return <MyAccount />;

      default:
        return <Dashboard />;
    }
  };

  const handleNavigation = (page) => {
    setActivePage(page);
    setSidebarOpen(false);
  };

  return (
    <div className="rider-layout">
      {sidebarOpen && (
        <div
          className="rider-mobile-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`rider-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="rider-sidebar-header">
          <div className="rider-brand">
            <div className="rider-brand-icon">
              <Bike size={24} />
            </div>

            <div>
              <h2>FoodHub</h2>
              <span>Rider Portal</span>
            </div>
          </div>

          <button
            className="rider-close-sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={21} />
          </button>
        </div>

        <div className="rider-profile">
          <div className="rider-avatar">{initials}</div>

          <div>
            <h3>{displayName}</h3>
            <span>Delivery Rider</span>
          </div>
        </div>

        <div className="rider-nav-label">RIDER MENU</div>

        <nav className="rider-navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`rider-nav-item ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => handleNavigation(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="rider-sidebar-footer">
          <button className="rider-back-admin" onClick={onBack}>
            <LogOut size={18} />
            <span>{isAdmin ? "Back to Admin" : "Sign Out"}</span>
          </button>
        </div>
      </aside>

      <main className="rider-main">
        <header className="rider-topbar">
          <div className="rider-topbar-left">
            <button
              className="rider-menu-button"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={22} />
            </button>

            <div>
              <h2>{activePage}</h2>
              <p>Welcome back, {displayName}!</p>
            </div>
          </div>

          <div className="rider-topbar-right">
            <button
              className="rider-notification-button"
              title="Notifications"
            >
              <Bell size={20} />
              <span className="rider-notification-dot" />
            </button>

            <div className="rider-topbar-avatar">{initials}</div>
          </div>
        </header>

        <div className="rider-content">
          {renderRiderPage()}
        </div>
      </main>
    </div>
  );
}

export default RiderLayout;
