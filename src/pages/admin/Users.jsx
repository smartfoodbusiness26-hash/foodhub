
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Users as UsersIcon,
  ShieldCheck,
  Store,
  Bike,
  Eye,
  UserCheck,
  UserX,
  X,
} from "lucide-react";

import "./Users.css";

const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";

const initialUsers = [
  {
    id: "USR-001",
    name: "Juan Dela Cruz",
    email: "juan@example.com",
    role: "Merchant",
    restaurant: "The Hungry Fork",
    joined: "Nov 10, 2026",
    status: "Active",
  },
  {
    id: "USR-002",
    name: "Maria Santos",
    email: "maria@example.com",
    role: "Merchant",
    restaurant: "Bella's Kitchen",
    joined: "Nov 12, 2026",
    status: "Active",
  },
  {
    id: "USR-003",
    name: "Pedro Reyes",
    email: "pedro@example.com",
    role: "Rider",
    restaurant: "Grill House",
    joined: "Nov 15, 2026",
    status: "Active",
  },
  {
    id: "USR-004",
    name: "Ana Garcia",
    email: "ana@example.com",
    role: "Rider",
    restaurant: "Sweet Cravings",
    joined: "Nov 17, 2026",
    status: "Inactive",
  },
  {
    id: "USR-005",
    name: "FoodHub Administrator",
    email: "admin@foodhub.com",
    role: "Admin",
    restaurant: "FoodHub Platform",
    joined: "Nov 01, 2026",
    status: "Active",
  },
  {
    id: "USR-006",
    name: "Carlo Mendoza",
    email: "carlo@example.com",
    role: "Merchant",
    restaurant: "Carlo's Food Corner",
    joined: "Nov 20, 2026",
    status: "Pending",
  },
];

function Users() {
  const [users, setUsers] = useState(DEMO_MODE ? initialUsers : []);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(!DEMO_MODE);
  const [error, setError] = useState("");
  const [invitationUrl, setInvitationUrl] = useState("");
  const [invitationWorking, setInvitationWorking] = useState(false);
  const [invitationCopied, setInvitationCopied] = useState(false);
  const [passwordResetUrl, setPasswordResetUrl] = useState("");
  const [passwordResetWorking, setPasswordResetWorking] = useState(false);
  const [passwordResetCopied, setPasswordResetCopied] = useState(false);

  const refreshUsers = useCallback(async () => {
    if (DEMO_MODE) return;
    try {
      const response = await fetch("/api/admin/users", { credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "User records could not be loaded.");
      setUsers((result.users || []).map((user) => ({
        id: user.id,
        name: user.full_name,
        email: user.email,
        role: ({ admin: "Admin", merchant: "Merchant", rider: "Rider", customer: "Customer" })[user.role] || "Customer",
        restaurant: user.organization || "—",
        joined: user.created_at ? new Date(user.created_at).toLocaleDateString() : "—",
        status: ({ active: "Active", inactive: "Inactive", pending: "Pending", locked: "Locked" })[user.status] || "Inactive",
      })));
      setError("");
    } catch (cause) {
      setError(cause.message || "User records could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(refreshUsers, 0);
    return () => window.clearTimeout(timer);
  }, [refreshUsers]);

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.name.toLowerCase().includes(search.toLowerCase()) ||
      user.email.toLowerCase().includes(search.toLowerCase()) ||
      user.id.toLowerCase().includes(search.toLowerCase());

    const matchesRole =
      roleFilter === "All" || user.role === roleFilter;

    const matchesStatus =
      statusFilter === "All" || user.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  const activeCount = users.filter((user) => user.status === "Active").length;
  const inactiveCount = users.filter((user) => user.status === "Inactive").length;
  const pendingCount = users.filter((user) => user.status === "Pending").length;

  async function toggleUserStatus(userId) {
    const target = users.find((user) => user.id === userId);
    if (!target) return;
    if (!DEMO_MODE && !window.confirm(
      target.status === "Active"
        ? "Deactivate " + target.name + "? They will be signed out immediately and will not be able to sign in."
        : "Reactivate " + target.name + "? Their account access will be restored."
    )) return;
    const nextStatus = target.status === "Active" ? "inactive" : "active";
    if (!DEMO_MODE) {
      try {
        const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
          method: "PATCH", credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Account status could not be updated.");
        await refreshUsers();
      } catch (cause) {
        setError(cause.message || "Account status could not be updated.");
        return;
      }
      setSelectedUser(null);
      return;
    }
    setUsers((currentUsers) =>
      currentUsers.map((user) => {
        if (user.id !== userId) return user;

        return {
          ...user,
          status: user.status === "Active" ? "Inactive" : "Active",
        };
      })
    );

    setSelectedUser(null);
  }

  async function renewInvitation(userId) {
    setInvitationWorking(true);
    setInvitationCopied(false);
    setError("");
    try {
      const response = await fetch("/api/admin/users/" + encodeURIComponent(userId) + "/invitation", {
        method: "POST",
        credentials: "same-origin",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Setup link could not be renewed.");
      setInvitationUrl(result.invitation.inviteUrl);
    } catch (cause) {
      setError(cause.message || "Setup link could not be renewed.");
    } finally {
      setInvitationWorking(false);
    }
  }

  async function copyInvitation() {
    try {
      await navigator.clipboard.writeText(invitationUrl);
      setInvitationCopied(true);
    } catch {
      setError("Copy was unavailable. Select the setup link and copy it manually.");
    }
  }

  async function createPasswordResetLink(userId) {
    setPasswordResetWorking(true);
    setPasswordResetCopied(false);
    setError("");
    try {
      const response = await fetch("/api/admin/users/" + encodeURIComponent(userId) + "/password-reset", {
        method: "POST",
        credentials: "same-origin",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Password reset link could not be created.");
      setPasswordResetUrl(result.reset.resetUrl);
    } catch (cause) {
      setError(cause.message || "Password reset link could not be created.");
    } finally {
      setPasswordResetWorking(false);
    }
  }

  async function copyPasswordReset() {
    try {
      await navigator.clipboard.writeText(passwordResetUrl);
      setPasswordResetCopied(true);
    } catch {
      setError("Copy was unavailable. Select the reset link and copy it manually.");
    }
  }

  function getRoleIcon(role) {
    if (role === "Admin") return <ShieldCheck size={15} />;
    if (role === "Merchant") return <Store size={15} />;
    if (role === "Rider") return <Bike size={15} />;
    return <UsersIcon size={15} />;
  }

  return (
    <div className="users-page">
      <div className="users-header">
        <div>
          <h1>Users Management</h1>
          <p>Manage FoodHub administrator, merchant, and rider accounts.</p>
        </div>
      </div>
      {error && <p className="user-demo-note" role="alert">{error}</p>}

      <div className="users-summary-grid">
        <div className="users-summary-card">
          <div className="users-summary-icon">
            <UsersIcon size={21} />
          </div>
          <span>Total Users</span>
          <strong>{users.length}</strong>
        </div>

        <div className="users-summary-card">
          <div className="users-summary-icon green">
            <UserCheck size={21} />
          </div>
          <span>Active Accounts</span>
          <strong>{activeCount}</strong>
        </div>

        <div className="users-summary-card">
          <div className="users-summary-icon red">
            <UserX size={21} />
          </div>
          <span>Inactive Accounts</span>
          <strong>{inactiveCount}</strong>
        </div>

        <div className="users-summary-card">
          <div className="users-summary-icon yellow">
            <ShieldCheck size={21} />
          </div>
          <span>Pending Accounts</span>
          <strong>{pendingCount}</strong>
        </div>
      </div>

      <div className="users-table-panel">
        <div className="users-panel-heading">
          <div>
            <h2>Platform Users</h2>
            <p>Search and manage registered accounts.</p>
          </div>
          <span className="users-count">{filteredUsers.length} users</span>
        </div>

        <div className="users-toolbar">
          <div className="users-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search name, email, or ID..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
          >
            <option value="All">All Roles</option>
            <option value="Admin">Admin</option>
            <option value="Merchant">Merchant</option>
            <option value="Rider">Rider</option>
            {!DEMO_MODE && <option value="Customer">Customer</option>}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Pending">Pending</option>
          </select>
        </div>

        <div className="users-table-wrapper">
          <table className="users-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Account ID</th>
                <th>Role</th>
                <th>Restaurant / Organization</th>
                <th>Date Joined</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="user-name-cell">
                      <div className="user-avatar">
                        {user.name.charAt(0)}
                      </div>
                      <div>
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </div>
                    </div>
                  </td>

                  <td>{user.id}</td>

                  <td>
                    <span className={`user-role ${user.role.toLowerCase()}`}>
                      {getRoleIcon(user.role)}
                      {user.role}
                    </span>
                  </td>

                  <td>{user.restaurant}</td>
                  <td>{user.joined}</td>

                  <td>
                    <span className={`user-status ${user.status.toLowerCase()}`}>
                      {user.status}
                    </span>
                  </td>

                  <td>
                    <button
                      className="user-view-button"
                      onClick={() => {
                        setSelectedUser(user);
                        setInvitationUrl("");
                        setInvitationCopied(false);
                        setPasswordResetUrl("");
                        setPasswordResetCopied(false);
                        setError("");
                      }}
                    >
                      <Eye size={15} />
                      View
                    </button>
                  </td>
                </tr>
              ))}

              {loading && <tr><td colSpan="7" className="users-empty">Loading users…</td></tr>}
              {!loading && filteredUsers.length === 0 && (
                <tr>
                  <td colSpan="7" className="users-empty">
                    No users found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedUser && (
        <div className="user-modal-overlay" onClick={() => setSelectedUser(null)}>
          <div
            className="user-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="user-modal-header">
              <div>
                <h2>User Details</h2>
                <p>Account information and management.</p>
              </div>
              <button onClick={() => setSelectedUser(null)} aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <div className="user-modal-profile">
              <div className="user-modal-avatar">
                {selectedUser.name.charAt(0)}
              </div>
              <div>
                <strong>{selectedUser.name}</strong>
                <span>{selectedUser.email}</span>
              </div>
            </div>

            <div className="user-detail-list">
              <div>
                <span>Account ID</span>
                <strong>{selectedUser.id}</strong>
              </div>
              <div>
                <span>Role</span>
                <strong>{selectedUser.role}</strong>
              </div>
              <div>
                <span>Restaurant / Organization</span>
                <strong>{selectedUser.restaurant}</strong>
              </div>
              <div>
                <span>Date Joined</span>
                <strong>{selectedUser.joined}</strong>
              </div>
              <div>
                <span>Account Status</span>
                <strong>{selectedUser.status}</strong>
              </div>
            </div>

            {!DEMO_MODE && selectedUser.status === "Pending" && ["Merchant", "Rider"].includes(selectedUser.role) && (
              <div className="user-invitation-tools">
                <button className="user-view-button" disabled={invitationWorking} onClick={() => renewInvitation(selectedUser.id)}>
                  {invitationWorking ? "Renewing link…" : "Renew setup link"}
                </button>
                {invitationUrl && (
                  <div className="user-invitation-link">
                    <label>New one-time setup link<input readOnly value={invitationUrl} onFocus={(event) => event.target.select()} /></label>
                    <button type="button" className="user-view-button" onClick={copyInvitation}>{invitationCopied ? "Copied" : "Copy link"}</button>
                    <small>This replaces the previous link, expires in 7 days, and must be delivered securely out of band.</small>
                  </div>
                )}
              </div>
            )}
            {!DEMO_MODE && selectedUser.status === "Active" && selectedUser.role === "Merchant" && (
              <div className="user-invitation-tools">
                <button className="user-view-button" disabled={passwordResetWorking} onClick={() => createPasswordResetLink(selectedUser.id)}>
                  {passwordResetWorking ? "Creating link…" : "Create password reset link"}
                </button>
                {passwordResetUrl && (
                  <div className="user-invitation-link">
                    <label>One-time password reset link<input readOnly value={passwordResetUrl} onFocus={(event) => event.target.select()} /></label>
                    <button type="button" className="user-view-button" onClick={copyPasswordReset}>{passwordResetCopied ? "Copied" : "Copy link"}</button>
                    <small>Expires in 7 days, signs out other sessions when used, and must be delivered securely out of band.</small>
                  </div>
                )}
              </div>
            )}

            <div className="user-modal-actions">
              {["Merchant", "Rider"].includes(selectedUser.role) && selectedUser.status !== "Pending" && selectedUser.status !== "Locked" && (
                <button
                  className={
                    selectedUser.status === "Active"
                      ? "deactivate-user-button"
                      : "activate-user-button"
                  }
                  onClick={() => toggleUserStatus(selectedUser.id)}
                >
                  {selectedUser.status === "Active" ? (
                    <>
                      <UserX size={16} />
                      Deactivate Account
                    </>
                  ) : (
                    <>
                      <UserCheck size={16} />
                      Activate Account
                    </>
                  )}
                </button>
              )}

              <button
                className="close-user-button"
                onClick={() => setSelectedUser(null)}
              >
                Close
              </button>
            </div>

            {DEMO_MODE ? <p className="user-demo-note">Demonstration only: account changes are temporary and reset when this page is refreshed.</p> : <p className="user-demo-note">Account status changes are recorded in the platform audit log. Deactivated users are signed out and cannot sign in.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

export default Users;
