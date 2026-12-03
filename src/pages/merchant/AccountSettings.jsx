
import { useState } from "react";
import {
  UserRound,
  Store,
  LockKeyhole,
  ShieldCheck,
  Save,
  Eye,
  EyeOff,
  CheckCircle,
} from "lucide-react";
import "./AccountSettings.css";

function AccountSettings() {
  const [profile, setProfile] = useState({
    ownerName: "Restaurant Owner",
    email: "owner@example.com",
    phone: "09171234567",
    restaurantName: "My Restaurant",
  });

  const [passwords, setPasswords] = useState({
    current: "",
    newPassword: "",
    confirm: "",
  });

  const [showPasswords, setShowPasswords] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  function updateProfile(event) {
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));

    setProfileMessage("");
  }

  function updatePassword(event) {
    const { name, value } = event.target;

    setPasswords((previous) => ({
      ...previous,
      [name]: value,
    }));

    setPasswordMessage("");
  }

  function handleProfileSubmit(event) {
    event.preventDefault();
    setProfileMessage("Profile changes saved in this demo session.");
  }

  function handlePasswordSubmit(event) {
    event.preventDefault();

    if (passwords.newPassword.length < 8) {
      setPasswordMessage("Your new password must have at least 8 characters.");
      return;
    }

    if (passwords.newPassword !== passwords.confirm) {
      setPasswordMessage("Your new passwords do not match.");
      return;
    }

    setPasswordMessage(
      "Password change request demonstrated successfully. Backend authentication is not connected yet."
    );

    setPasswords({
      current: "",
      newPassword: "",
      confirm: "",
    });
  }

  return (
    <div className="account-settings-page">
      <div className="account-settings-heading">
        <div>
          <h2>Account Settings</h2>
          <p>Manage your merchant profile and account security.</p>
        </div>

        <div className="account-settings-badge">
          <ShieldCheck size={16} />
          Merchant Account
        </div>
      </div>

      <div className="account-settings-profile-card">
        <div className="account-settings-avatar">M</div>

        <div>
          <h3>{profile.ownerName || "Merchant Owner"}</h3>
          <p>{profile.email}</p>
          <span>Restaurant Owner</span>
        </div>
      </div>

      <section className="account-settings-panel">
        <div className="account-settings-panel-heading">
          <div className="account-settings-section-icon">
            <UserRound size={20} />
          </div>

          <div>
            <h3>Personal Information</h3>
            <p>Update the contact information for your merchant account.</p>
          </div>
        </div>

        <form onSubmit={handleProfileSubmit}>
          <div className="account-settings-form-grid">
            <div className="account-settings-field">
              <label>Owner's Full Name</label>
              <input
                name="ownerName"
                value={profile.ownerName}
                onChange={updateProfile}
                required
              />
            </div>

            <div className="account-settings-field">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                value={profile.email}
                onChange={updateProfile}
                required
              />
            </div>

            <div className="account-settings-field">
              <label>Phone Number</label>
              <input
                type="tel"
                name="phone"
                value={profile.phone}
                onChange={updateProfile}
                required
              />
            </div>
          </div>

          <div className="account-settings-form-actions">
            <button type="submit" className="account-settings-save-button">
              <Save size={17} />
              Save Personal Information
            </button>

            {profileMessage && (
              <span className="account-settings-success-message">
                <CheckCircle size={15} />
                {profileMessage}
              </span>
            )}
          </div>
        </form>
      </section>

      <section className="account-settings-panel">
        <div className="account-settings-panel-heading">
          <div className="account-settings-section-icon">
            <Store size={20} />
          </div>

          <div>
            <h3>Restaurant Account</h3>
            <p>Basic information connected to your merchant account.</p>
          </div>
        </div>

        <div className="account-settings-field">
          <label>Restaurant Name</label>
          <input
            value={profile.restaurantName}
            onChange={(event) =>
              setProfile((previous) => ({
                ...previous,
                restaurantName: event.target.value,
              }))
            }
          />
        </div>

        <p className="account-settings-information">
          Your restaurant's public details, menu, operating hours, and delivery
          settings can also be managed under Store Settings.
        </p>
      </section>

      <section className="account-settings-panel">
        <div className="account-settings-panel-heading">
          <div className="account-settings-section-icon">
            <LockKeyhole size={20} />
          </div>

          <div>
            <h3>Change Password</h3>
            <p>Use a strong password to protect your merchant account.</p>
          </div>
        </div>

        <form onSubmit={handlePasswordSubmit}>
          <div className="account-settings-password-fields">
            <div className="account-settings-field">
              <label>Current Password</label>
              <div className="account-settings-password-input">
                <input
                  type={showPasswords ? "text" : "password"}
                  name="current"
                  value={passwords.current}
                  onChange={updatePassword}
                  placeholder="Enter current password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords(!showPasswords)}
                  aria-label="Toggle password visibility"
                >
                  {showPasswords ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="account-settings-field">
              <label>New Password</label>
              <input
                type={showPasswords ? "text" : "password"}
                name="newPassword"
                value={passwords.newPassword}
                onChange={updatePassword}
                placeholder="Enter new password"
                required
              />
            </div>

            <div className="account-settings-field">
              <label>Confirm New Password</label>
              <input
                type={showPasswords ? "text" : "password"}
                name="confirm"
                value={passwords.confirm}
                onChange={updatePassword}
                placeholder="Confirm new password"
                required
              />
            </div>
          </div>

          <p className="account-settings-password-hint">
            Your new password must contain at least 8 characters.
          </p>

          {passwordMessage && (
            <p className="account-settings-password-message">
              {passwordMessage}
            </p>
          )}

          <button type="submit" className="account-settings-save-button">
            <LockKeyhole size={17} />
            Update Password
          </button>
        </form>
      </section>

      <div className="account-settings-demo-note">
        Demonstration interface only. Profile changes are held in browser
        memory, and password changes are not connected to real authentication.
      </div>
    </div>
  );
}

export default AccountSettings;
