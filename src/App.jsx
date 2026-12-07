
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Store,
  CreditCard,
  ShieldCheck,
  Users,
  Settings,
  Menu,
  X,
  LogOut,
  ArrowUpRight,
  Bike,
  Wallet,
  Clock,
  CheckCircle,
  BarChart3,
  SlidersHorizontal,
} from "lucide-react";

import "./App.css";

import Login from "./auth/Login";
import RiderInvitation from "./auth/RiderInvitation";
import MerchantInvitation from "./auth/MerchantInvitation";
import PasswordReset from "./auth/PasswordReset";
import Home from "./pages/storefront/Home";

import Restaurants from "./pages/admin/Restaurants";
import Subscriptions from "./pages/admin/Subscriptions";
import PaymentVerification from "./pages/admin/PaymentVerification";
import PlansPricing from "./pages/admin/PlansPricing";
import PlatformPricing from "./pages/admin/PlatformPricing";
import Reports from "./pages/admin/Reports";
import UsersPage from "./pages/admin/Users";
import SystemSettings from "./pages/admin/SystemSettings";

import MerchantLayout from "./layouts/MerchantLayout";
import RiderLayout from "./layouts/RiderLayout";

const adminNavigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Restaurants", icon: Store },
  { name: "Subscriptions", icon: CreditCard },
  { name: "Payment Verification", icon: ShieldCheck },
  { name: "Plans & Pricing", icon: Wallet },
  { name: "Platform Pricing", icon: SlidersHorizontal },
  { name: "Reports", icon: BarChart3 },
  { name: "Users", icon: Users },
  { name: "System Settings", icon: Settings },
];

function PortalLogout({ onLogout }) {
  return (
    <button
      onClick={onLogout}
      style={{
        position: "fixed",
        bottom: "20px",
        right: "20px",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        gap: "8px",
        padding: "12px 18px",
        background: "#1e293b",
        color: "#ffffff",
        border: "none",
        borderRadius: "9px",
        cursor: "pointer",
        fontWeight: "bold",
        boxShadow: "0 4px 12px rgba(0,0,0,0.18)",
      }}
    >
      <LogOut size={17} />
      Sign Out
    </button>
  );
}

function Sidebar({
  activePage,
  setActivePage,
  openMerchant,
  openRider,
  onLogout,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">F</div>

          <div>
            <h2>FoodHub</h2>
            <span>ADMINISTRATION</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-section-label">
          MAIN MENU
        </div>

        <nav className="sidebar-navigation">
          {adminNavigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => {
                  setActivePage(item.name);
                  setMobileOpen(false);
                }}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            className="admin-merchant-switch"
            onClick={openMerchant}
          >
            <Store size={18} />
            <span>Open Merchant Portal</span>
            <ArrowUpRight size={16} />
          </button>

          <button
            className="admin-merchant-switch"
            onClick={openRider}
          >
            <Bike size={18} />
            <span>Open Rider Portal</span>
            <ArrowUpRight size={16} />
          </button>

          <button
            className="sidebar-user"
            onClick={onLogout}
            title="Sign out of FoodHub Admin"
          >
            <div className="user-avatar">A</div>

            <div>
              <strong>FoodHub Admin</strong>
              <span>Administrator</span>
            </div>

            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <button
        className="admin-mobile-menu"
        onClick={() => setMobileOpen(true)}
      >
        <Menu size={22} />
      </button>
    </>
  );
}

function AdminHeader({ activePage }) {
  return (
    <header className="topbar">
      <div>
        <h1>{activePage}</h1>
        <p>FoodHub Platform Administration</p>
      </div>

      <div className="topbar-right">
        <div className="admin-header-date">
          November 24, 2026
        </div>

        <div className="admin-header-avatar">
          A
        </div>
      </div>
    </header>
  );
}

function DashboardHome({
  setActivePage,
  openMerchant,
  openRider,
}) {
  const stats = [
    {
      title: "Total Restaurants",
      value: "128",
      detail: "Registered restaurants",
      icon: Store,
      color: "blue",
    },
    {
      title: "Active Subscriptions",
      value: "96",
      detail: "Currently subscribed",
      icon: CreditCard,
      color: "green",
    },
    {
      title: "Pending Payments",
      value: "12",
      detail: "Awaiting verification",
      icon: Clock,
      color: "orange",
    },
    {
      title: "Completed Orders",
      value: "2,458",
      detail: "Across the platform",
      icon: CheckCircle,
      color: "purple",
    },
  ];

  return (
    <div className="dashboard-content">
      <div className="dashboard-welcome">
        <div>
          <h2>Welcome to FoodHub Admin!</h2>
          <p>Here's an overview of your platform.</p>
        </div>

        <button
          className="admin-primary-button"
          onClick={() => setActivePage("Restaurants")}
        >
          View Restaurants
        </button>
      </div>

      <div className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="stat-card" key={stat.title}>
              <div className={`stat-icon ${stat.color}`}>
                <Icon size={22} />
              </div>

              <div>
                <span>{stat.title}</span>
                <h3>{stat.value}</h3>
                <small>{stat.detail}</small>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Platform Overview</h3>
              <p>FoodHub management at a glance</p>
            </div>
          </div>

          <div className="overview-list">
            <div>
              <span className="overview-icon green">
                <CheckCircle size={19} />
              </span>

              <div>
                <strong>Active Restaurants</strong>
                <small>Restaurants currently operating</small>
              </div>

              <strong>96</strong>
            </div>

            <div>
              <span className="overview-icon orange">
                <Clock size={19} />
              </span>

              <div>
                <strong>Pending Verifications</strong>
                <small>Payments requiring review</small>
              </div>

              <strong>12</strong>
            </div>

            <div>
              <span className="overview-icon blue">
                <Users size={19} />
              </span>

              <div>
                <strong>Registered Users</strong>
                <small>Merchants, riders and admins</small>
              </div>

              <strong>384</strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Quick Actions</h3>
              <p>Frequently used administration tools</p>
            </div>
          </div>

          <div className="quick-links">
            <button onClick={() => setActivePage("Restaurants")}>
              <Store size={19} />
              <span>Manage Restaurants</span>
              <ArrowUpRight size={16} />
            </button>

            <button
              onClick={() => setActivePage("Payment Verification")}
            >
              <ShieldCheck size={19} />
              <span>Verify Payments</span>
              <ArrowUpRight size={16} />
            </button>

            <button onClick={() => setActivePage("Subscriptions")}>
              <CreditCard size={19} />
              <span>Manage Subscriptions</span>
              <ArrowUpRight size={16} />
            </button>

            <button onClick={() => setActivePage("Reports")}>
              <BarChart3 size={19} />
              <span>View Reports</span>
              <ArrowUpRight size={16} />
            </button>
          </div>
        </section>
      </div>

      <section className="panel merchant-shortcut-panel">
        <div>
          <h3>Merchant Portal</h3>
          <p>
            Open the restaurant management interface to view the
            merchant dashboard and restaurant tools.
          </p>
        </div>

        <button
          className="admin-primary-button"
          onClick={openMerchant}
        >
          Open Merchant Portal <ArrowUpRight size={17} />
        </button>
      </section>

      <section className="panel merchant-shortcut-panel">
        <div>
          <h3>Rider Portal</h3>
          <p>
            Open the delivery rider interface to view assigned
            deliveries and update delivery statuses.
          </p>
        </div>

        <button
          className="admin-primary-button"
          onClick={openRider}
        >
          Open Rider Portal <Bike size={17} />
        </button>
      </section>

      <div className="dashboard-footer-note">
        FoodHub Admin Dashboard — Sample demonstration data.
      </div>
    </div>
  );
}

function App() {
  const [invitation, setInvitation] = useState(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const riderToken = params.get("riderInvite");
    const merchantToken = params.get("merchantInvite");
    const passwordResetToken = params.get("passwordReset");
    return riderToken ? { type: "rider", token: riderToken } : merchantToken ? { type: "merchant", token: merchantToken } : passwordResetToken ? { type: "passwordReset", token: passwordResetToken } : null;
  });
  const inviteToken = invitation?.token || "";
  const [activePage, setActivePage] = useState("Overview");
  const [user, setUser] = useState(null);
  const [currentPortal, setCurrentPortal] = useState(null);
  const [authChecking, setAuthChecking] = useState(
    !inviteToken && !(import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false"),
  );

  useEffect(() => {
    if (!authChecking || inviteToken) return;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json();
      })
      .then((result) => {
        if (result?.user) {
          setUser({ email: result.user.email, role: result.user.role, fullName: result.user.full_name });
          setCurrentPortal(result.user.role);
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecking(false));
  }, [authChecking, inviteToken]);

  function handleLogin(loginData) {
    if (loginData.accessToken) sessionStorage.setItem("foodhub_session_token", loginData.accessToken);
    setUser(loginData);
    setCurrentPortal(loginData.role);
  }

  function handleRiderInvitationAccepted(sessionUser) {
    if (sessionUser.accessToken) sessionStorage.setItem("foodhub_session_token", sessionUser.accessToken);
    setUser({ email: sessionUser.email, role: sessionUser.role, fullName: sessionUser.full_name });
    setCurrentPortal(sessionUser.role);
    setInvitation(null);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }

  function handleLogout() {
    if (!(import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false")) {
      fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
      sessionStorage.removeItem("foodhub_session_token");
    }
    setUser(null);
    setCurrentPortal(null);
    setActivePage("Overview");
  }

  function openMerchant() {
    setCurrentPortal("merchant");
  }

  function openRider() {
    setCurrentPortal("rider");
  }

  if (invitation?.type === "rider") return <RiderInvitation token={inviteToken} onAccepted={handleRiderInvitationAccepted} />;
  if (invitation?.type === "merchant") return <MerchantInvitation token={inviteToken} onAccepted={handleRiderInvitationAccepted} />;
  if (invitation?.type === "passwordReset") return <PasswordReset token={inviteToken} onComplete={() => {
    setInvitation(null);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }} />;

  if (authChecking) {
    return <div role="status" className="auth-loading">Loading your FoodHub session…</div>;
  }

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  if (currentPortal === "customer") {
    return (
      <>
        <Home />
        <PortalLogout onLogout={handleLogout} />
      </>
    );
  }

  if (currentPortal === "merchant") {
    return (
      <>
        <MerchantLayout
          merchantEmail={user.email}
          onBack={() => {
            if (user.role === "admin") {
              setCurrentPortal("admin");
            } else {
              handleLogout();
            }
          }}
        />

        <PortalLogout onLogout={handleLogout} />
      </>
    );
  }

  if (currentPortal === "rider") {
    return (
      <>
        <RiderLayout
          riderName={user.fullName}
          isAdmin={user.role === "admin"}
          onBack={() => {
            if (user.role === "admin") {
              setCurrentPortal("admin");
            } else {
              handleLogout();
            }
          }}
        />

        <PortalLogout onLogout={handleLogout} />
      </>
    );
  }

  if (currentPortal === "admin" && user.role === "admin") {
    function renderAdminPage() {
      switch (activePage) {
        case "Restaurants":
          return <Restaurants />;

        case "Subscriptions":
          return <Subscriptions />;

        case "Payment Verification":
          return <PaymentVerification />;

        case "Plans & Pricing":
          return <PlansPricing />;

        case "Platform Pricing":
          return <PlatformPricing />;

        case "Reports":
          return <Reports />;

        case "Users":
          return <UsersPage />;

        case "System Settings":
          return <SystemSettings />;

        case "Overview":
        default:
          return (
            <DashboardHome
              setActivePage={setActivePage}
              openMerchant={openMerchant}
              openRider={openRider}
            />
          );
      }
    }

    return (
      <div className="admin-layout">
        <Sidebar
          activePage={activePage}
          setActivePage={setActivePage}
          openMerchant={openMerchant}
          openRider={openRider}
          onLogout={handleLogout}
        />

        <main className="main-area">
          <AdminHeader activePage={activePage} />
          {renderAdminPage()}
        </main>
      </div>
    );
  }

  return <Login onLogin={handleLogin} />;
}

export default App;
