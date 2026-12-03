
import { useState } from "react";
import {
  Search,
  CalendarDays,
  Package,
  CheckCircle,
  PhilippinePeso,
  MapPin,
  Clock,
  Eye,
  X,
} from "lucide-react";

import "./DeliveryHistory.css";
import LiveDeliveries from "./LiveDeliveries";

const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";

const sampleHistory = [
  {
    id: "ORD-1046",
    customer: "Ana Lopez",
    address: "Ubay, Labason",
    items: "Chicken Rice Meal x2",
    amount: 440,
    date: "November 24, 2026",
    time: "11:30 AM",
    status: "Delivered",
    earnings: 45,
  },
  {
    id: "ORD-1042",
    customer: "Robert Garcia",
    address: "Poblacion, Labason",
    items: "Beef Burger x1, Fries x1",
    amount: 280,
    date: "November 23, 2026",
    time: "5:15 PM",
    status: "Delivered",
    earnings: 40,
  },
  {
    id: "ORD-1039",
    customer: "Michelle Cruz",
    address: "Antonino, Labason",
    items: "Chicken Burger x2",
    amount: 300,
    date: "November 23, 2026",
    time: "2:20 PM",
    status: "Delivered",
    earnings: 50,
  },
  {
    id: "ORD-1035",
    customer: "Daniel Reyes",
    address: "Poblacion, Labason",
    items: "Pork Sisig x1",
    amount: 190,
    date: "November 22, 2026",
    time: "12:45 PM",
    status: "Delivered",
    earnings: 35,
  },
];

function DemoDeliveryHistory() {
  const [history, setHistory] = useState(sampleHistory);
  const [search, setSearch] = useState("");
  const [selectedDelivery, setSelectedDelivery] = useState(null);
  const [dateFilter, setDateFilter] = useState("All");

  const filteredHistory = history.filter((delivery) => {
    const matchesSearch =
      delivery.id.toLowerCase().includes(search.toLowerCase()) ||
      delivery.customer.toLowerCase().includes(search.toLowerCase()) ||
      delivery.address.toLowerCase().includes(search.toLowerCase());

    const matchesDate =
      dateFilter === "All" ||
      (dateFilter === "Today" &&
        delivery.date === "November 24, 2026") ||
      (dateFilter === "Yesterday" &&
        delivery.date === "November 23, 2026");

    return matchesSearch && matchesDate;
  });

  const totalEarnings = filteredHistory.reduce(
    (total, delivery) => total + delivery.earnings,
    0
  );

  function closeDetails() {
    setSelectedDelivery(null);
  }

  return (
    <div className="rider-history-page">
      <div className="rider-history-heading">
        <div>
          <h2>Delivery History</h2>
          <p>Review your previously completed deliveries.</p>
        </div>
      </div>

      <div className="rider-history-stats">
        <div className="rider-history-stat">
          <div className="rider-history-stat-icon green">
            <CheckCircle size={21} />
          </div>
          <div>
            <span>Completed Deliveries</span>
            <h3>{history.length}</h3>
          </div>
        </div>

        <div className="rider-history-stat">
          <div className="rider-history-stat-icon blue">
            <PhilippinePeso size={21} />
          </div>
          <div>
            <span>Delivery Earnings</span>
            <h3>₱{totalEarnings.toLocaleString("en-PH")}</h3>
          </div>
        </div>

        <div className="rider-history-stat">
          <div className="rider-history-stat-icon orange">
            <Package size={21} />
          </div>
          <div>
            <span>Displayed Records</span>
            <h3>{filteredHistory.length}</h3>
          </div>
        </div>
      </div>

      <div className="rider-history-panel">
        <div className="rider-history-toolbar">
          <div className="rider-history-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search order, customer or address..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="rider-history-filter">
            <CalendarDays size={17} />
            <select
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
            >
              <option value="All">All Dates</option>
              <option value="Today">Today</option>
              <option value="Yesterday">Yesterday</option>
            </select>
          </div>
        </div>

        <div className="rider-history-table-wrapper">
          <table className="rider-history-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Delivery Date</th>
                <th>Order Amount</th>
                <th>Your Earnings</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredHistory.map((delivery) => (
                <tr key={delivery.id}>
                  <td>
                    <strong>{delivery.id}</strong>
                  </td>

                  <td>
                    <strong>{delivery.customer}</strong>
                    <small>{delivery.address}</small>
                  </td>

                  <td>
                    <strong>{delivery.date}</strong>
                    <small>{delivery.time}</small>
                  </td>

                  <td>₱{delivery.amount.toLocaleString("en-PH")}</td>

                  <td className="rider-history-earnings">
                    ₱{delivery.earnings.toLocaleString("en-PH")}
                  </td>

                  <td>
                    <span className="rider-history-status">
                      <CheckCircle size={13} />
                      Delivered
                    </span>
                  </td>

                  <td>
                    <button
                      className="rider-history-view-button"
                      onClick={() => setSelectedDelivery(delivery)}
                    >
                      <Eye size={15} />
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredHistory.length === 0 && (
            <div className="rider-history-empty">
              <Package size={30} />
              <h3>No deliveries found</h3>
              <p>Try changing your search or date filter.</p>
            </div>
          )}
        </div>
      </div>

      {selectedDelivery && (
        <div
          className="rider-history-modal-overlay"
          onClick={closeDetails}
        >
          <div
            className="rider-history-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="rider-history-modal-header">
              <div>
                <h3>Delivery Details</h3>
                <p>{selectedDelivery.id}</p>
              </div>

              <button onClick={closeDetails}>
                <X size={20} />
              </button>
            </div>

            <div className="rider-history-modal-body">
              <div className="rider-history-detail">
                <span>Customer</span>
                <strong>{selectedDelivery.customer}</strong>
              </div>

              <div className="rider-history-detail">
                <span>Delivery Address</span>
                <strong>
                  <MapPin size={15} />
                  {selectedDelivery.address}
                </strong>
              </div>

              <div className="rider-history-detail">
                <span>Ordered Items</span>
                <strong>{selectedDelivery.items}</strong>
              </div>

              <div className="rider-history-detail">
                <span>Delivery Time</span>
                <strong>
                  <Clock size={15} />
                  {selectedDelivery.date} — {selectedDelivery.time}
                </strong>
              </div>

              <div className="rider-history-detail">
                <span>Order Amount</span>
                <strong>
                  ₱{selectedDelivery.amount.toLocaleString("en-PH")}
                </strong>
              </div>

              <div className="rider-history-detail earnings">
                <span>Your Delivery Earnings</span>
                <strong>
                  ₱{selectedDelivery.earnings.toLocaleString("en-PH")}
                </strong>
              </div>

              <div className="rider-history-modal-status">
                <CheckCircle size={17} />
                Successfully Delivered
              </div>
            </div>

            <button
              className="rider-history-close-button"
              onClick={closeDetails}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DeliveryHistory() {
  return DEMO_MODE ? <DemoDeliveryHistory /> : <LiveDeliveries variant="history" />;
}
