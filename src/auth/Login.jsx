
import { useState } from "react";
import {
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  Utensils,
  ArrowRight,
} from "lucide-react";
import "./Login.css";

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    const demoAccounts = [
      {
        email: "admin@foodhub.com",
        password: "admin123",
        role: "admin",
      },
      {
        email: "merchant@foodhub.com",
        password: "merchant123",
        role: "merchant",
      },
      {
        email: "rider@foodhub.com",
        password: "rider123",
        role: "rider",
      },
      {
        email: "customer@foodhub.com",
        password: "customer123",
        role: "customer",
      },
    ];

    if (import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false") {
      const account = demoAccounts.find(
        (item) => item.email.toLowerCase() === email.trim().toLowerCase() && item.password === password
      );
      if (!account) {
        setError("Invalid demo email or password.");
        return;
      }
      onLogin?.({ email: account.email, role: account.role });
      return;
    }

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Sign in failed.");
        return;
      }
      onLogin?.({ email: result.user.email, role: result.user.role, fullName: result.user.full_name, accessToken: result.accessToken });
    } catch {
      setError("FoodHub could not reach the server. Please try again.");
    }
  };

  return (
    <div className="foodhub-login-page">
      <div className="login-brand">
        <div className="login-brand-icon">
          <Utensils size={27} />
        </div>

        <div>
          <h1>FoodHub</h1>
          <p>Restaurant Management Platform</p>
        </div>
      </div>

      <div className="login-card">
        <div className="login-card-heading">
          <h2>Welcome Back!</h2>
          <p>Sign in to access your FoodHub account.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="login-field">
            <label>Email Address</label>

            <div className="login-input-wrapper">
              <Mail size={18} />

              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
          </div>

          <div className="login-field">
            <label>Password</label>

            <div className="login-input-wrapper">
              <LockKeyhole size={18} />

              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="login-password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="login-submit-button">
            Sign In
            <ArrowRight size={18} />
          </button>
        </form>

        {import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false" && <div className="login-demo-accounts">
          <h3>Demo Login Accounts</h3>

          <p><strong>Admin:</strong> admin@foodhub.com</p>
          <p><strong>Merchant:</strong> merchant@foodhub.com</p>
          <p><strong>Rider:</strong> rider@foodhub.com</p>
          <p><strong>Customer:</strong> customer@foodhub.com</p>

          <span>Use the corresponding password ending in 123, such as admin123.</span>
        </div>}
      </div>

      <p className="login-footer">
        © 2026 FoodHub. All rights reserved.
      </p>
    </div>
  );
}

export default Login;
