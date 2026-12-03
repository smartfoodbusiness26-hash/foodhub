
import { useState } from "react";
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
  const [users, setUsers] = useState(initialUsers);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedUser, setSelectedUser] = useState(null);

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

  function toggleUserStatus(userId) {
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

  function getRoleIcon(role) {
    if (role === "Admin") return <ShieldCheck size={15} />;
    if (role === "Merchant") return <Store size={15} />;
    return <Bike size={15} />;
  }

  return (
    <div className="users-page">
      <div className="users-header">
        <div>
          <h1>Users Management</h1>
          <p>Manage FoodHub administrator, merchant, and rider accounts.</p>
        </div>
      </div>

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
                      onClick={() => setSelectedUser(user)}
                    >
                      <Eye size={15} />
                      View
                    </button>
                  </td>
                </tr>
              ))}

              {filteredUsers.length === 0 && (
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

            <div className="user-modal-actions">
              {selectedUser.status !== "Pending" && (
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

            <p className="user-demo-note">
              Demonstration only: account changes are temporary and reset
              when this page is refreshed.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Users;
