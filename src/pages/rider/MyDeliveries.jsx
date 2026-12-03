
import { useState } from "react";
import {
  Package,
  MapPin,
  Phone,
  Navigation,
  CheckCircle,
  Clock,
  XCircle,
  Search,
  Bike,
} from "lucide-react";
import "./MyDeliveries.css";
import LiveDeliveries from "./LiveDeliveries";

const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";

function DemoMyDeliveries() {
  const [deliveries, setDeliveries] = useState([
    {
      id: "ORD-1048",
      customer: "Maria Garcia",
      phone: "09171234567",
      address: "Poblacion, Labason, Zamboanga del Norte",
      items: ["Chicken Burger x2", "Iced Tea x1"],
      amount: 350,
      status: "Assigned",
    },
    {
      id: "ORD-1047",
      customer: "Carlos Mendoza",
      phone: "09281234567",
      address: "Antonino, Labason, Zamboanga del Norte",
      items: ["Beef Burger x1", "French Fries x1"],
      amount: 280,
      status: "Picked Up",
    },
  ]);

  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  const updateStatus = (id, newStatus) => {
    setDeliveries((current) =>
      current.map((delivery) =>
        delivery.id === id
          ? { ...delivery, status: newStatus }
          : delivery
      )
    );
  };

  const openMaps = (address) => {
    const url =
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(address);

    window.open(url, "_blank", "noopener,noreferrer");
  };

  const filteredDeliveries = deliveries.filter((delivery) => {
    const matchesFilter =
      filter === "All" || delivery.status === filter;

    const matchesSearch =
      delivery.id.toLowerCase().includes(search.toLowerCase()) ||
      delivery.customer.toLowerCase().includes(search.toLowerCase()) ||
      delivery.address.toLowerCase().includes(search.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const getStatusClass = (status) => {
    return status.toLowerCase().replace(/\s+/g, "-");
  };

  const getNextAction = (delivery) => {
    if (delivery.status === "Assigned") {
      return (
        <>
          <button
            className="delivery-action primary"
            onClick={() => updateStatus(delivery.id, "Accepted")}
          >
            Accept Delivery
          </button>

          <button
            className="delivery-action danger"
            onClick={() => {
              if (window.confirm("Decline this delivery assignment?")) {
                updateStatus(delivery.id, "Declined");
              }
            }}
          >
            Decline
          </button>
        </>
      );
    }

    if (delivery.status === "Accepted") {
      return (
        <button
          className="delivery-action primary"
          onClick={() => updateStatus(delivery.id, "Picked Up")}
        >
          Mark as Picked Up
        </button>
      );
    }

    if (delivery.status === "Picked Up") {
      return (
        <button
          className="delivery-action success"
          onClick={() => updateStatus(delivery.id, "Delivered")}
        >
          <CheckCircle size={16} />
          Mark as Delivered
        </button>
      );
    }

    return null;
  };

  return (
    <div className="my-deliveries-page">
      <div className="deliveries-heading">
        <div>
          <h1>My Deliveries</h1>
          <p>Manage your assigned customer deliveries.</p>
        </div>

        <div className="delivery-heading-icon">
          <Bike size={25} />
        </div>
      </div>

      <div className="delivery-summary">
        <div className="delivery-summary-card">
          <Package size={22} />
          <div>
            <h3>
              {deliveries.filter((d) => d.status === "Assigned").length}
            </h3>
            <p>New Assignments</p>
          </div>
        </div>

        <div className="delivery-summary-card">
          <Clock size={22} />
          <div>
            <h3>
              {
                deliveries.filter(
                  (d) =>
                    d.status === "Accepted" ||
                    d.status === "Picked Up"
                ).length
              }
            </h3>
            <p>In Progress</p>
          </div>
        </div>

        <div className="delivery-summary-card">
          <CheckCircle size={22} />
          <div>
            <h3>
              {deliveries.filter((d) => d.status === "Delivered").length}
            </h3>
            <p>Delivered</p>
          </div>
        </div>
      </div>

      <div className="deliveries-toolbar">
        <div className="delivery-search">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search order, customer or address..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="All">All Deliveries</option>
          <option value="Assigned">Assigned</option>
          <option value="Accepted">Accepted</option>
          <option value="Picked Up">Picked Up</option>
          <option value="Delivered">Delivered</option>
          <option value="Declined">Declined</option>
        </select>
      </div>

      <div className="deliveries-list">
        {filteredDeliveries.length === 0 ? (
          <div className="deliveries-empty">
            <Package size={38} />
            <h3>No deliveries found</h3>
            <p>There are no deliveries matching your search.</p>
          </div>
        ) : (
          filteredDeliveries.map((delivery) => (
            <div className="my-delivery-card" key={delivery.id}>
              <div className="my-delivery-top">
                <div>
                  <span className="delivery-order-label">ORDER</span>
                  <h3>{delivery.id}</h3>
                </div>

                <span
                  className={`delivery-status ${getStatusClass(
                    delivery.status
                  )}`}
                >
                  {delivery.status}
                </span>
              </div>

              <div className="my-delivery-details">
                <div className="delivery-detail-row">
                  <Package size={18} />
                  <div>
                    <strong>Customer</strong>
                    <p>{delivery.customer}</p>
                  </div>
                </div>

                <div className="delivery-detail-row">
                  <MapPin size={18} />
                  <div>
                    <strong>Delivery Address</strong>
                    <p>{delivery.address}</p>
                  </div>
                </div>

                <div className="delivery-detail-row">
                  <Package size={18} />
                  <div>
                    <strong>Order Items</strong>
                    {delivery.items.map((item, index) => (
                      <p key={index}>{item}</p>
                    ))}
                  </div>
                </div>
              </div>

              <div className="delivery-customer-actions">
                <a
                  href={`tel:${delivery.phone}`}
                  className="delivery-contact-button"
                >
                  <Phone size={16} />
                  Call Customer
                </a>

                <button
                  className="delivery-contact-button"
                  onClick={() => openMaps(delivery.address)}
                >
                  <Navigation size={16} />
                  Navigate
                </button>
              </div>

              <div className="my-delivery-bottom">
                <div>
                  <span>Order Amount</span>
                  <strong>₱{delivery.amount.toLocaleString("en-PH")}</strong>
                </div>

                <div className="delivery-status-actions">
                  {getNextAction(delivery)}
                </div>
              </div>

              {delivery.status === "Delivered" && (
                <div className="delivery-completed-note">
                  <CheckCircle size={16} />
                  Delivery completed successfully.
                </div>
              )}

              {delivery.status === "Declined" && (
                <div className="delivery-declined-note">
                  <XCircle size={16} />
                  You declined this assignment.
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function MyDeliveries() {
  return DEMO_MODE ? <DemoMyDeliveries /> : <LiveDeliveries />;
}
