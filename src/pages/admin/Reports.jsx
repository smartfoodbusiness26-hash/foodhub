
import {
  Store,
  CreditCard,
  Wallet,
  TrendingUp,
  Users,
  ClipboardCheck,
  Download,
} from "lucide-react";

import "./Reports.css";

function Reports() {
  const summaryCards = [
    {
      title: "Total Restaurants",
      value: "128",
      note: "All registered restaurants",
      icon: Store,
    },
    {
      title: "Active Subscriptions",
      value: "96",
      note: "Currently subscribed",
      icon: CreditCard,
    },
    {
      title: "Subscription Revenue",
      value: "₱19,104",
      note: "Monthly recurring revenue",
      icon: Wallet,
    },
    {
      title: "Transaction Fee Revenue",
      value: "₱8,450",
      note: "Completed-order fees",
      icon: TrendingUp,
    },
  ];

  const monthlyRevenue = [
    { month: "June", subscription: 12000, fees: 4200 },
    { month: "July", subscription: 13500, fees: 5100 },
    { month: "August", subscription: 14800, fees: 5900 },
    { month: "September", subscription: 16200, fees: 6400 },
    { month: "October", subscription: 17500, fees: 7200 },
    { month: "November", subscription: 19104, fees: 8450 },
  ];

  const maxRevenue = Math.max(
    ...monthlyRevenue.map((item) => item.subscription + item.fees)
  );

  const paymentSummary = [
    { label: "Approved Payments", value: "₱42,850", status: "approved" },
    { label: "Pending Verification", value: "₱4,200", status: "pending" },
    { label: "Rejected Payments", value: "₱1,500", status: "rejected" },
  ];

  const formatCurrency = (amount) =>
    "₱" + amount.toLocaleString("en-PH");

  return (
    <div className="reports-page">
      <div className="reports-header">
        <div>
          <h1>Platform Reports</h1>
          <p>Monitor FoodHub platform performance and revenue.</p>
        </div>

        <button
          className="report-export-button"
          onClick={() => window.print()}
        >
          <Download size={17} />
          Export / Print
        </button>
      </div>

      <div className="reports-filter">
        <div>
          <span>REPORTING PERIOD</span>
          <strong>June – November 2026</strong>
        </div>
        <div className="report-period-label">Demo Report Data</div>
      </div>

      <div className="reports-summary-grid">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <div className="report-summary-card" key={card.title}>
              <div className="report-summary-top">
                <span>{card.title}</span>
                <div className="report-summary-icon">
                  <Icon size={20} />
                </div>
              </div>

              <h2>{card.value}</h2>
              <p>{card.note}</p>
            </div>
          );
        })}
      </div>

      <div className="reports-content-grid">
        <div className="report-panel revenue-panel">
          <div className="report-panel-heading">
            <div>
              <h2>Monthly Revenue Overview</h2>
              <p>Subscription and transaction fee revenue</p>
            </div>
            <TrendingUp size={20} />
          </div>

          <div className="revenue-legend">
            <span>
              <i className="legend-subscription" />
              Subscription Revenue
            </span>
            <span>
              <i className="legend-fees" />
              Transaction Fees
            </span>
          </div>

          <div className="revenue-chart">
            {monthlyRevenue.map((item) => {
              const subscriptionHeight =
                (item.subscription / maxRevenue) * 190;

              const feeHeight = (item.fees / maxRevenue) * 190;

              return (
                <div className="revenue-column" key={item.month}>
                  <div className="revenue-bar-area">
                    <div
                      className="revenue-bar subscription-bar"
                      style={{ height: `${subscriptionHeight}px` }}
                      title={`Subscription: ${formatCurrency(item.subscription)}`}
                    />
                    <div
                      className="revenue-bar fee-bar"
                      style={{ height: `${feeHeight}px` }}
                      title={`Transaction fees: ${formatCurrency(item.fees)}`}
                    />
                  </div>
                  <span>{item.month}</span>
                </div>
              );
            })}
          </div>

          <div className="revenue-total">
            <div>
              <span>November Total Revenue</span>
              <strong>₱27,554</strong>
            </div>
            <div>
              <span>Combined Revenue</span>
              <strong>₱27,554</strong>
            </div>
          </div>
        </div>

        <div className="report-panel">
          <div className="report-panel-heading">
            <div>
              <h2>Payment Collection</h2>
              <p>Payment verification summary</p>
            </div>
            <Wallet size={20} />
          </div>

          <div className="payment-report-list">
            {paymentSummary.map((payment) => (
              <div className="payment-report-item" key={payment.label}>
                <div>
                  <span className={`payment-report-dot ${payment.status}`} />
                  <span>{payment.label}</span>
                </div>
                <strong>{payment.value}</strong>
              </div>
            ))}
          </div>

          <div className="collection-note">
            Payment figures are demonstration values and are not connected
            to real GCash transactions.
          </div>
        </div>
      </div>

      <div className="reports-bottom-grid">
        <div className="report-panel">
          <div className="report-panel-heading">
            <div>
              <h2>Subscription Overview</h2>
              <p>Illustrative subscription distribution</p>
            </div>
            <Users size={20} />
          </div>

          <div className="subscription-breakdown">
            <div className="breakdown-item">
              <span>Active</span>
              <strong>96</strong>
              <div className="breakdown-track">
                <div className="breakdown-fill active-fill" style={{ width: "75%" }} />
              </div>
            </div>

            <div className="breakdown-item">
              <span>Pending</span>
              <strong>14</strong>
              <div className="breakdown-track">
                <div className="breakdown-fill pending-fill" style={{ width: "11%" }} />
              </div>
            </div>

            <div className="breakdown-item">
              <span>Past Due</span>
              <strong>10</strong>
              <div className="breakdown-track">
                <div className="breakdown-fill pastdue-fill" style={{ width: "8%" }} />
              </div>
            </div>

            <div className="breakdown-item">
              <span>Suspended</span>
              <strong>8</strong>
              <div className="breakdown-track">
                <div className="breakdown-fill suspended-fill" style={{ width: "6%" }} />
              </div>
            </div>
          </div>
        </div>

        <div className="report-panel report-info-panel">
          <div className="report-panel-heading">
            <div>
              <h2>Report Information</h2>
              <p>Data coverage and reporting notes</p>
            </div>
            <ClipboardCheck size={20} />
          </div>

          <div className="report-info-list">
            <div>
              <span>Reporting period</span>
              <strong>June – November 2026</strong>
            </div>
            <div>
              <span>Revenue sources</span>
              <strong>Subscriptions + Fees</strong>
            </div>
            <div>
              <span>Transaction fee rate</span>
              <strong>1%</strong>
            </div>
            <div>
              <span>Subscription price</span>
              <strong>₱199/month</strong>
            </div>
          </div>

          <div className="collection-note">
            Reports will use verified invoices and fee records once the
            backend is connected.
          </div>
        </div>
      </div>
    </div>
  );
}

export default Reports;
