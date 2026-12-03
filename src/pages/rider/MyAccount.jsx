
import { useState } from "react";
import {
  UserRound,
  Phone,
  Mail,
  Bike,
  LockKeyhole,
  Save,
  Eye,
  EyeOff,
} from "lucide-react";
import "./MyAccount.css";

function MyAccount() {
  const [profile, setProfile] = useState({
    fullName: "Mark Santos",
    phone: "09171234567",
    email: "mark.santos@example.com",
    vehicleType: "Motorcycle",
    plateNumber: "ABC-1234",
  });

  const [passwords, setPasswords] = useState({
    current: "",
    newPassword: "",
    confirm: "",
  });

  const [showPasswords, setShowPasswords] = useState(false);
  const [message, setMessage] = useState("");

  const handleProfileChange = (e) => {
    const { name, value } = e.target;

    setProfile((current) => ({
      ...current,
      [name]: value,
    }));

    setMessage("");
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;

    setPasswords((current) => ({
      ...current,
      [name]: value,
    }));

    setMessage("");
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setMessage("Profile changes saved in this demo session.");
  };

  const handleChangePassword = (e) => {
    e.preventDefault();

    if (
      !passwords.current ||
      !passwords.newPassword ||
      !passwords.confirm
    ) {
      setMessage("Please complete all password fields.");
      return;
    }

    if (passwords.newPassword.length < 8) {
      setMessage("Your new password must have at least 8 characters.");
      return;
    }

    if (passwords.newPassword !== passwords.confirm) {
      setMessage("New password and confirmation do not match.");
      return;
    }

    setMessage("Password change demonstrated successfully. No real password was changed.");

    setPasswords({
      current: "",
      newPassword: "",
      confirm: "",
    });
  };

  return (
    <div className="rider-account-page">
      <div className="rider-account-heading">
        <div>
          <h1>My Account</h1>
          <p>Manage your personal and rider information.</p>
        </div>

        <div className="rider-account-heading-icon">
          <UserRound size={25} />
        </div>
      </div>

      <div className="rider-account-profile-card">
        <div className="rider-account-avatar">MS</div>

        <div>
          <h2>{profile.fullName || "Rider Name"}</h2>
          <p>FoodHub Delivery Rider</p>
          <span className="rider-account-active">Active Rider</span>
        </div>
      </div>

      {message && (
        <div className="rider-account-message" role="status">
          {message}
        </div>
      )}

      <form
        className="rider-account-card"
        onSubmit={handleSaveProfile}
      >
        <div className="rider-account-section-title">
          <UserRound size={20} />
          <div>
            <h3>Personal Information</h3>
            <p>Update your personal contact details.</p>
          </div>
        </div>

        <div className="rider-account-form-grid">
          <div className="rider-account-field">
            <label>Full Name</label>
            <input
              type="text"
              name="fullName"
              value={profile.fullName}
              onChange={handleProfileChange}
              required
            />
          </div>

          <div className="rider-account-field">
            <label>Contact Number</label>
            <div className="rider-account-input-icon">
              <Phone size={17} />
              <input
                type="tel"
                name="phone"
                value={profile.phone}
                onChange={handleProfileChange}
                required
              />
            </div>
          </div>

          <div className="rider-account-field full-width">
            <label>Email Address</label>
            <div className="rider-account-input-icon">
              <Mail size={17} />
              <input
                type="email"
                name="email"
                value={profile.email}
                onChange={handleProfileChange}
                required
              />
            </div>
          </div>
        </div>

        <div className="rider-account-form-footer">
          <button type="submit" className="rider-account-save-button">
            <Save size={17} />
            Save Profile
          </button>
        </div>
      </form>

      <form
        className="rider-account-card"
        onSubmit={handleSaveProfile}
      >
        <div className="rider-account-section-title">
          <Bike size={20} />
          <div>
            <h3>Vehicle Information</h3>
            <p>Your registered delivery vehicle.</p>
          </div>
        </div>

        <div className="rider-account-form-grid">
          <div className="rider-account-field">
            <label>Vehicle Type</label>
            <select
              name="vehicleType"
              value={profile.vehicleType}
              onChange={handleProfileChange}
            >
              <option value="Motorcycle">Motorcycle</option>
              <option value="Bicycle">Bicycle</option>
              <option value="Car">Car</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="rider-account-field">
            <label>Plate Number</label>
            <input
              type="text"
              name="plateNumber"
              value={profile.plateNumber}
              onChange={handleProfileChange}
              placeholder="Enter plate number"
            />
          </div>
        </div>

        <div className="rider-account-form-footer">
          <button type="submit" className="rider-account-save-button">
            <Save size={17} />
            Save Vehicle Information
          </button>
        </div>
      </form>

      <form
        className="rider-account-card"
        onSubmit={handleChangePassword}
      >
        <div className="rider-account-section-title">
          <LockKeyhole size={20} />
          <div>
            <h3>Change Password</h3>
            <p>Update your account password.</p>
          </div>
        </div>

        <div className="rider-account-form-grid">
          {[
            {
              label: "Current Password",
              name: "current",
            },
            {
              label: "New Password",
              name: "newPassword",
            },
            {
              label: "Confirm New Password",
              name: "confirm",
            },
          ].map((field) => (
            <div className="rider-account-field full-width" key={field.name}>
              <label>{field.label}</label>

              <div className="rider-account-input-icon">
                <LockKeyhole size={17} />

                <input
                  type={showPasswords ? "text" : "password"}
                  name={field.name}
                  value={passwords[field.name]}
                  onChange={handlePasswordChange}
                  placeholder={field.label}
                />

                <button
                  type="button"
                  className="rider-password-toggle"
                  onClick={() =>
                    setShowPasswords((current) => !current)
                  }
                  aria-label={
                    showPasswords ? "Hide passwords" : "Show passwords"
                  }
                >
                  {showPasswords ? (
                    <EyeOff size={17} />
                  ) : (
                    <Eye size={17} />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="rider-account-form-footer">
          <button type="submit" className="rider-account-save-button">
            <LockKeyhole size={17} />
            Update Password
          </button>
        </div>
      </form>
    </div>
  );
}

export default MyAccount;
