
import { useState } from "react";
import {
  Bike,
  MapPin,
  Phone,
  Clock,
  CheckCircle,
  Package,
  Navigation,
} from "lucide-react";
import "./Dashboard.css";
import LiveDeliveries from "./LiveDeliveries";

const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";

const initialDeliveries = [
  {
    id: "ORD-1048",
    customer: "Maria Garcia",
    phone: "09171234567",
    address: "Poblacion, Labason",
    items: "Chicken Burger x2, Iced Tea x1",
    amount: 350,
    status: "Assigned",
  },
  {
    id: "ORD-1047",
    customer: "Carlos Mendoza",
    phone: "09281234567",
    address: "Antonino, Labason",
    items: "Beef Burger x1, French Fries x1",
    amount: 280,
    status: "Picked Up",
  },
];

function DemoDashboard() {
  const [deliveries, setDeliveries] = useState(initialDeliveries);

  function updateDelivery(id, nextStatus) {
    setDeliveries((previous) =>
      previous.map((delivery) =>
        delivery.id === id
          ? { ...delivery, status: nextStatus }
          : delivery
      )
    );
  }

  const activeDeliveries = deliveries.filter(
    (delivery) => delivery.status !== "Delivered"
  );

  const completedDeliveries = deliveries.filter(
    (delivery) => delivery.status === "Delivered"
  );

  function getNextAction(delivery) {
    if (delivery.status === "Assigned") {
      return {
        label: "Accept Delivery",
        nextStatus: "Accepted",
      };
    }

    if (delivery.status === "Accepted") {
      return {
        label: "Mark as Picked Up",
        nextStatus: "Picked Up",
      };
    }

    if (delivery.status === "Picked Up") {
      return {
        label: "Mark as Delivered",
        nextStatus: "Delivered",
      };
    }

    return null;
  }

  return (
    <div className="rider-dashboard">
      <div className="rider-welcome">
        <div>
          <h2>Welcome, Mark!</h2>
          <p>Here is your delivery activity for today.</p>
        </div>

        <div className="rider-online-status">
          <span />
          Available for Deliveries
        </div>
      </div>

      <div className="rider-stat-grid">
        <div className="rider-stat-card">
          <div className="rider-stat-icon blue">
            <Package size={22} />
          </div>
          <div>
            <span>Active Deliveries</span>
            <h3>{activeDeliveries.length}</h3>
          </div>
        </div>

        <div className="rider-stat-card">
          <div className="rider-stat-icon green">
            <CheckCircle size={22} />
          </div>
          <div>
            <span>Completed Today</span>
            <h3>{completedDeliveries.length}</h3>
          </div>
        </div>

        <div className="rider-stat-card">
          <div className="rider-stat-icon orange">
            <Bike size={22} />
          </div>
          <div>
            <span>Total Deliveries</span>
            <h3>48</h3>
          </div>
        </div>
      </div>

      <section className="rider-deliveries-section">
        <div className="rider-section-heading">
          <div>
            <h3>My Assigned Deliveries</h3>
            <p>Orders assigned to your rider account.</p>
          </div>

          <span>{activeDeliveries.length} Active</span>
        </div>

        {deliveries.length === 0 ? (
          <div className="rider-empty-state">
            <Package size={36} />
            <strong>No assigned deliveries</strong>
            <p>New delivery assignments will appear here.</p>
          </div>
        ) : (
          <div className="rider-delivery-list">
            {deliveries.map((delivery) => {
              const action = getNextAction(delivery);

              return (
                <article className="rider-delivery-card" key={delivery.id}>
                  <div className="rider-delivery-top">
                    <div>
                      <span className="rider-order-label">
                        ORDER NUMBER
                      </span>
                      <h4>{delivery.id}</h4>
                    </div>

                    <span
                      className={`rider-delivery-status ${
                        delivery.status === "Delivered"
                          ? "delivered"
                          : "in-progress"
                      }`}
                    >
                      {delivery.status}
                    </span>
                  </div>

                  <div className="rider-customer-details">
                    <strong>{delivery.customer}</strong>

                    <a href={`tel:${delivery.phone}`}>
                      <Phone size={14} />
                      {delivery.phone}
                    </a>
                  </div>

                  <div className="rider-delivery-info">
                    <div>
                      <MapPin size={17} />
                      <span>{delivery.address}</span>
                    </div>

                    <div>
                      <Package size={17} />
                      <span>{delivery.items}</span>
                    </div>

                    <div>
                      <Clock size={17} />
                      <span>Delivery amount: ₱{delivery.amount}</span>
                    </div>
                  </div>

                  <div className="rider-delivery-actions">
                    <button
                      className="rider-navigation-button"
                      onClick={() =>
                        window.open(
                          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            delivery.address
                          )}`,
                          "_blank",
                          "noopener,noreferrer"
                        )
                      }
                    >
                      <Navigation size={16} />
                      Navigate
                    </button>

                    {action && (
                      <button
                        className="rider-action-button"
                        onClick={() =>
                          updateDelivery(delivery.id, action.nextStatus)
                        }
                      >
                        {action.label}
                      </button>
                    )}

                    {delivery.status === "Delivered" && (
                      <span className="rider-completed-label">
                        <CheckCircle size={16} />
                        Delivery Completed
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <p className="rider-demo-note">
        Demonstration data only. Real delivery assignments, customer details,
        and delivery status updates will be connected to the FoodHub backend.
      </p>
    </div>
  );
}

export default function Dashboard() {
  return DEMO_MODE ? <DemoDashboard /> : <LiveDeliveries variant="dashboard" />;
}
