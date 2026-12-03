
import { useEffect, useState } from "react";
import {
  Bike,
  Plus,
  Search,
  Phone,
  MapPin,
  UserRound,
  X,
  Edit,
  Power,
  ShoppingBag,
  Clock,
  CheckCircle,
} from "lucide-react";

import "./DeliveryRiders.css";
import LiveDeliveryManagement from "./LiveDeliveryManagement";

const CUSTOMER_ORDERS_KEY = "foodhub_customer_orders";
const RIDERS_STORAGE_KEY = "foodhub_merchant_riders";
const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";

function getCustomerOrders() {
  try {
    const saved = localStorage.getItem(CUSTOMER_ORDERS_KEY);
    const parsed = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Unable to load customer orders:", error);
    return [];
  }
}

function getSavedRiders() {
  try {
    const saved = localStorage.getItem(RIDERS_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Unable to load riders:", error);
    return [];
  }
}

function getCustomerName(order) {
  const customer = order.customer;

  if (typeof order.customerName === "string") {
    return order.customerName;
  }

  if (typeof customer === "string") {
    return customer;
  }

  if (customer && typeof customer === "object") {
    return (
      customer.fullName ||
      customer.name ||
      customer.customerName ||
      "Customer"
    );
  }

  return "Customer";
}

function getCustomerPhone(order) {
  const customer = order.customer;

  return (
    order.customerPhone ||
    order.phone ||
    (customer && typeof customer === "object"
      ? customer.phone || customer.phoneNumber
      : "") ||
    "Not provided"
  );
}

function formatAddress(order) {
  const customer = order.customer || {};

  const delivery =
    order.deliveryAddress ||
    (typeof customer === "object"
      ? customer.deliveryAddress || customer.address
      : "") ||
    order.address ||
    order.customerAddress;

  if (typeof delivery === "string" && delivery.trim()) {
    return delivery.trim();
  }

  if (delivery && typeof delivery === "object") {
    const parts = [
      delivery.address,
      delivery.street,
      delivery.barangay,
      delivery.landmark,
      delivery.city,
      delivery.province,
    ].filter(
      (value) =>
        typeof value === "string" && value.trim()
    );

    if (parts.length > 0) {
      return [...new Set(parts)].join(", ");
    }
  }

  return "No delivery address provided";
}

function getCustomerAssignments() {
  return getCustomerOrders()
    .filter((order) => {
      const orderStatus = String(order.status || "").toLowerCase();
      const deliveryStatus = String(
        order.deliveryStatus || ""
      ).toLowerCase();

      // Completed, cancelled and rejected orders are not active assignments.
      if (
        ["completed", "cancelled", "canceled", "rejected"].includes(
          orderStatus
        )
      ) {
        return false;
      }

      return [
        "ready",
        "ready for pickup",
        "out for delivery",
        "delivered",
      ].includes(orderStatus) || [
        "ready",
        "ready for pickup",
        "out for delivery",
        "delivered",
      ].includes(deliveryStatus);
    })
    .map((order) => {
      const orderStatus = String(
        order.status || ""
      ).toLowerCase();

      const savedDeliveryStatus = String(
        order.deliveryStatus || ""
      ).toLowerCase();

      let deliveryStatus = "Ready for Pickup";

      if (
        savedDeliveryStatus === "delivered" ||
        orderStatus === "delivered"
      ) {
        deliveryStatus = "Delivered";
      } else if (
        savedDeliveryStatus === "out for delivery" ||
        orderStatus === "out for delivery"
      ) {
        deliveryStatus = "Out for Delivery";
      }

      return {
        id: `customer-${order.orderNumber || order.id}`,
        source: "customer",
        sourceOrderNumber: order.orderNumber || order.id,
        order: order.orderNumber || `FH-${order.id}`,
        customer: getCustomerName(order),
        phone: getCustomerPhone(order),
        address: formatAddress(order),
        rider:
          order.deliveryRider ||
          order.rider ||
          "Unassigned",
        status: deliveryStatus,
        total: Number(
          order.total ??
          order.subtotal ??
          order.totalAmount ??
          0
        ),
      };
    });
}

function loadAssignments() {
  return getCustomerAssignments();
}

function updateSavedCustomerOrder(orderNumber, updates) {
  const orders = getCustomerOrders();

  const updatedOrders = orders.map((order) => {
    if (
      order.orderNumber !== orderNumber &&
      order.id !== orderNumber
    ) {
      return order;
    }

    return {
      ...order,
      ...updates,
    };
  });

  localStorage.setItem(
    CUSTOMER_ORDERS_KEY,
    JSON.stringify(updatedOrders)
  );

  window.dispatchEvent(
    new Event("foodhub-orders-updated")
  );
}

function DemoDeliveryRiders() {
  const [riders, setRiders] = useState(getSavedRiders);
  const [assignments, setAssignments] = useState(loadAssignments);

  const [search, setSearch] = useState("");
  const [showRiderModal, setShowRiderModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);

  const [editingRider, setEditingRider] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const emptyForm = {
    name: "",
    phone: "",
    vehicle: "Motorcycle",
    plate: "",
  };

  const [form, setForm] = useState(emptyForm);

  // Save the rider list so it remains after refreshing.
  useEffect(() => {
    localStorage.setItem(
      RIDERS_STORAGE_KEY,
      JSON.stringify(riders)
    );
  }, [riders]);

  useEffect(() => {
    function refreshAssignments() {
      setAssignments(loadAssignments());
    }

    window.addEventListener("storage", refreshAssignments);
    window.addEventListener(
      "foodhub-orders-updated",
      refreshAssignments
    );

    return () => {
      window.removeEventListener("storage", refreshAssignments);
      window.removeEventListener(
        "foodhub-orders-updated",
        refreshAssignments
      );
    };
  }, []);

  const activeRiders = riders.filter(
    (rider) => rider.status === "Active"
  ).length;

  const activeDeliveries = assignments.filter(
    (item) => item.status === "Out for Delivery"
  ).length;

  const pendingAssignments = assignments.filter(
    (item) =>
      item.status === "Ready for Pickup" &&
      item.rider === "Unassigned"
  ).length;

  const filteredRiders = riders.filter((rider) =>
    `${rider.name} ${rider.phone}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  function openAddRider() {
    setEditingRider(null);
    setForm(emptyForm);
    setShowRiderModal(true);
  }

  function openEditRider(rider) {
    setEditingRider(rider);

    setForm({
      name: rider.name,
      phone: rider.phone,
      vehicle: rider.vehicle,
      plate: rider.plate === "N/A" ? "" : rider.plate,
    });

    setShowRiderModal(true);
  }

  function saveRider(event) {
    event.preventDefault();

    if (editingRider) {
      setRiders((previous) =>
        previous.map((rider) =>
          rider.id === editingRider.id
            ? {
                ...rider,
                ...form,
                plate: form.plate || "N/A",
              }
            : rider
        )
      );
    } else {
      setRiders((previous) => [
        ...previous,
        {
          id: Date.now(),
          ...form,
          plate: form.plate || "N/A",
          status: "Active",
          deliveries: 0,
        },
      ]);
    }

    setShowRiderModal(false);
    setForm(emptyForm);
  }

  function toggleRiderStatus(id) {
    setRiders((previous) =>
      previous.map((rider) =>
        rider.id === id
          ? {
              ...rider,
              status:
                rider.status === "Active"
                  ? "Inactive"
                  : "Active",
            }
          : rider
      )
    );
  }

  function openAssign(order) {
    setSelectedOrder(order);
    setShowAssignModal(true);
  }

  function assignRider(riderName) {
    if (!selectedOrder) return;

    if (selectedOrder.source === "customer") {
      updateSavedCustomerOrder(
        selectedOrder.sourceOrderNumber,
        {
          deliveryRider: riderName,
        }
      );
    }

    setAssignments((previous) =>
      previous.map((item) =>
        item.id === selectedOrder.id
          ? { ...item, rider: riderName }
          : item
      )
    );

    setShowAssignModal(false);
    setSelectedOrder(null);
  }

  function updateDeliveryStatus(item, status) {
    if (item.source === "customer") {
      updateSavedCustomerOrder(
        item.sourceOrderNumber,
        {
          status,
          deliveryStatus: status,
        }
      );
    }

    setAssignments((previous) =>
      previous.map((assignment) =>
        assignment.id === item.id
          ? { ...assignment, status }
          : assignment
      )
    );
  }

  return (
    <div className="merchant-delivery-page">
      <div className="delivery-welcome">
        <div>
          <h2>Delivery & Riders</h2>
          <p>Manage your delivery team and order assignments.</p>
        </div>

        <button
          className="delivery-add-button"
          onClick={openAddRider}
        >
          <Plus size={18} />
          Add Rider
        </button>
      </div>

      <div className="delivery-summary-grid">
        <div className="delivery-summary-card">
          <div className="delivery-summary-icon orange">
            <Bike size={22} />
          </div>
          <div>
            <strong>{riders.length}</strong>
            <span>Total Riders</span>
          </div>
        </div>

        <div className="delivery-summary-card">
          <div className="delivery-summary-icon green">
            <CheckCircle size={22} />
          </div>
          <div>
            <strong>{activeRiders}</strong>
            <span>Active Riders</span>
          </div>
        </div>

        <div className="delivery-summary-card">
          <div className="delivery-summary-icon blue">
            <ShoppingBag size={22} />
          </div>
          <div>
            <strong>{activeDeliveries}</strong>
            <span>Out for Delivery</span>
          </div>
        </div>

        <div className="delivery-summary-card">
          <div className="delivery-summary-icon red">
            <Clock size={22} />
          </div>
          <div>
            <strong>{pendingAssignments}</strong>
            <span>Unassigned Orders</span>
          </div>
        </div>
      </div>

      <div className="delivery-panel">
        <div className="delivery-panel-heading">
          <div>
            <h3>My Delivery Riders</h3>
            <p>Manage your restaurant's delivery personnel.</p>
          </div>

          <div className="delivery-search">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search riders..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        <div className="delivery-table-wrapper">
          <table className="delivery-table">
            <thead>
              <tr>
                <th>Rider</th>
                <th>Contact</th>
                <th>Vehicle</th>
                <th>Deliveries</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredRiders.map((rider) => (
                <tr key={rider.id}>
                  <td>
                    <div className="delivery-rider-name">
                      <div className="delivery-rider-avatar">
                        {rider.name.charAt(0)}
                      </div>
                      <strong>{rider.name}</strong>
                    </div>
                  </td>

                  <td>{rider.phone}</td>

                  <td>
                    <div>
                      {rider.vehicle}
                      <small className="delivery-plate">
                        {rider.plate}
                      </small>
                    </div>
                  </td>

                  <td>{rider.deliveries}</td>

                  <td>
                    <span
                      className={`delivery-status ${
                        rider.status === "Active"
                          ? "active"
                          : "inactive"
                      }`}
                    >
                      {rider.status}
                    </span>
                  </td>

                  <td>
                    <div className="delivery-actions">
                      <button
                        title="Edit rider"
                        onClick={() => openEditRider(rider)}
                      >
                        <Edit size={16} />
                      </button>

                      <button
                        title="Activate or deactivate rider"
                        onClick={() => toggleRiderStatus(rider.id)}
                      >
                        <Power size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredRiders.length === 0 && (
                <tr>
                  <td colSpan="6" className="delivery-no-results">
                    No riders added yet. Select Add Rider to register your first rider.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="delivery-panel">
        <div className="delivery-panel-heading">
          <div>
            <h3>Delivery Assignments</h3>
            <p>Assign ready orders to your active riders.</p>
          </div>
        </div>

        <div className="delivery-assignment-list">
          {assignments.map((item) => (
            <div
              className="delivery-assignment-card"
              key={item.id}
            >
              <div className="delivery-assignment-main">
                <div className="delivery-order-icon">
                  <ShoppingBag size={20} />
                </div>

                <div>
                  <strong>{item.order}</strong>
                  <span>{item.customer}</span>

                  <small>
                    <Phone size={13} />
                    {item.phone}
                  </small>

                  <small>
                    <MapPin size={13} />
                    {item.address}
                  </small>

                  <small>
                    Total: ₱
                    {Number(item.total || 0).toLocaleString("en-PH", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </small>
                </div>
              </div>

              <div className="delivery-assignment-details">
                <span className="delivery-rider-assigned">
                  <UserRound size={14} />
                  {item.rider}
                </span>

                <span
                  className={`delivery-order-status ${
                    item.status === "Delivered"
                      ? "delivered"
                      : item.status === "Out for Delivery"
                      ? "out"
                      : "ready"
                  }`}
                >
                  {item.status}
                </span>
              </div>

              <div className="delivery-assignment-actions">
                {item.status === "Ready for Pickup" &&
                  item.rider === "Unassigned" && (
                    <button
                      className="delivery-assign-button"
                      onClick={() => openAssign(item)}
                    >
                      Assign Rider
                    </button>
                  )}

                {item.status === "Ready for Pickup" &&
                  item.rider !== "Unassigned" && (
                    <button
                      className="delivery-assign-button"
                      onClick={() =>
                        updateDeliveryStatus(
                          item,
                          "Out for Delivery"
                        )
                      }
                    >
                      Start Delivery
                    </button>
                  )}

                {item.status === "Out for Delivery" && (
                  <button
                    className="delivery-complete-button"
                    onClick={() =>
                      updateDeliveryStatus(item, "Delivered")
                    }
                  >
                    Mark Delivered
                  </button>
                )}
              </div>
            </div>
          ))}

          {assignments.length === 0 && (
            <p className="delivery-no-results">
              No orders currently need delivery.
            </p>
          )}
        </div>
      </div>

      {showRiderModal && (
        <div
          className="delivery-modal-overlay"
          onClick={() => setShowRiderModal(false)}
        >
          <div
            className="delivery-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="delivery-modal-heading">
              <h3>
                {editingRider ? "Edit Rider" : "Add New Rider"}
              </h3>

              <button
                type="button"
                onClick={() => setShowRiderModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveRider}>
              <div className="delivery-form-group">
                <label>Rider Full Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      name: event.target.value,
                    })
                  }
                  placeholder="Enter rider's full name"
                  required
                />
              </div>

              <div className="delivery-form-group">
                <label>Contact Number</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      phone: event.target.value,
                    })
                  }
                  placeholder="09XXXXXXXXX"
                  required
                />
              </div>

              <div className="delivery-form-group">
                <label>Vehicle Type</label>
                <select
                  value={form.vehicle}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      vehicle: event.target.value,
                    })
                  }
                >
                  <option>Motorcycle</option>
                  <option>Bicycle</option>
                  <option>Car</option>
                  <option>Other</option>
                </select>
              </div>

              <div className="delivery-form-group">
                <label>Plate Number (if applicable)</label>
                <input
                  type="text"
                  value={form.plate}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      plate: event.target.value,
                    })
                  }
                  placeholder="Enter plate number"
                />
              </div>

              <div className="delivery-modal-actions">
                <button
                  type="button"
                  className="delivery-cancel-button"
                  onClick={() => setShowRiderModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="delivery-save-button"
                >
                  {editingRider ? "Save Changes" : "Add Rider"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAssignModal && selectedOrder && (
        <div
          className="delivery-modal-overlay"
          onClick={() => setShowAssignModal(false)}
        >
          <div
            className="delivery-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="delivery-modal-heading">
              <h3>Assign Delivery Rider</h3>

              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <p className="delivery-assign-description">
              Select an active rider for order {selectedOrder.order}.
            </p>

            <div className="delivery-rider-options">
              {riders
                .filter((rider) => rider.status === "Active")
                .map((rider) => (
                  <button
                    type="button"
                    key={rider.id}
                    className="delivery-rider-option"
                    onClick={() => assignRider(rider.name)}
                  >
                    <div className="delivery-rider-avatar">
                      {rider.name.charAt(0)}
                    </div>

                    <div>
                      <strong>{rider.name}</strong>
                      <span>{rider.vehicle}</span>
                    </div>

                    <Phone size={16} />
                  </button>
                ))}

              {activeRiders === 0 && (
                <p>No active riders available. Add a rider first.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="delivery-demo-notice">
        <strong>Development Preview:</strong> Customer orders and
        delivery statuses are synchronized through browser storage.
        Rider information is also stored in this browser. Secure rider
        accounts and live delivery tracking will be connected to the
        backend later.
      </div>
    </div>
  );
}

export default function DeliveryRiders() {
  return DEMO_MODE ? <DemoDeliveryRiders /> : <LiveDeliveryManagement />;
}
