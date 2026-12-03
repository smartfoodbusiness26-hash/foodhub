
import { useEffect, useState } from "react";
import {
  CheckCircle,
  CreditCard,
  Percent,
  CalendarDays,
  ShieldCheck,
  Truck,
} from "lucide-react";
import "./PlansPricing.css";

const defaultSettings = {
  monthlySubscription: "199",
  transactionFee: "1",
  gracePeriod: "5",
  riderDeliveryShare: "80",
  foodhubDeliveryShare: "20",
};

function PlansPricing() {
  const [settings, setSettings] = useState(defaultSettings);

  useEffect(() => {
    const loadSettings = () => {
      try {
        const saved = localStorage.getItem("foodhub_platform_settings");

        if (saved) {
          const parsed = JSON.parse(saved);

          setSettings({
            ...defaultSettings,
            ...parsed,
          });
        }
      } catch (error) {
        console.error("Unable to load FoodHub pricing settings:", error);
      }
    };

    loadSettings();

    // Refresh displayed prices when settings are changed in another tab.
    window.addEventListener("storage", loadSettings);

    return () => {
      window.removeEventListener("storage", loadSettings);
    };
  }, []);

  const plan = {
    name: "FoodHub Hybrid Plan",
    price: Number(settings.monthlySubscription) || 0,
    fee: Number(settings.transactionFee) || 0,
    billing: "Monthly",
    status: "Active",
  };

  const riderShare = Number(settings.riderDeliveryShare) || 0;
  const foodhubShare = Number(settings.foodhubDeliveryShare) || 0;
  const totalShare = riderShare + foodhubShare;

  const features = [
    "Restaurant-branded ordering website",
    "Merchant management portal",
    "Order and menu management",
    "Restaurant-managed delivery riders",
    "Customer ordering and checkout",
    "Subscription and billing management",
    "Sales and order reports",
    "Google Maps integration",
  ];

  return (
    <div className="plans-page">
      <div className="plans-header">
        <div>
          <h1>Plans & Pricing</h1>
          <p>Manage FoodHub subscription plans and platform fees.</p>
        </div>

        <div className="plan-status">
          <CheckCircle size={16} />
          Plan Configuration Active
        </div>
      </div>

      <div className="pricing-overview">
        <div className="pricing-card">
          <div className="pricing-card-top">
            <div className="pricing-icon">
              <CreditCard size={23} />
            </div>
            <span className="pricing-label">
              MONTHLY SUBSCRIPTION
            </span>
          </div>

          <h2>
            ₱{plan.price.toLocaleString("en-PH")}
            <span>/month</span>
          </h2>

          <p>Fixed monthly platform subscription fee.</p>
        </div>

        <div className="pricing-card">
          <div className="pricing-card-top">
            <div className="pricing-icon">
              <Percent size={23} />
            </div>
            <span className="pricing-label">TRANSACTION FEE</span>
          </div>

          <h2>
            {plan.fee}%<span> per order</span>
          </h2>

          <p>Charged on eligible completed food orders.</p>
        </div>

        <div className="pricing-card">
          <div className="pricing-card-top">
            <div className="pricing-icon">
              <CalendarDays size={23} />
            </div>
            <span className="pricing-label">BILLING CYCLE</span>
          </div>

          <h2>Monthly</h2>

          <p>Based on each merchant's activation date.</p>
        </div>
      </div>

      <div className="plan-details-grid">
        <div className="plan-details-card">
          <div className="plan-details-heading">
            <div>
              <span className="section-eyebrow">
                CURRENT SUBSCRIPTION PLAN
              </span>
              <h2>{plan.name}</h2>
            </div>

            <span className="active-plan-badge">
              <CheckCircle size={14} />
              {plan.status}
            </span>
          </div>

          <div className="plan-price-details">
            <div>
              <span>Monthly subscription</span>
              <strong>
                ₱{plan.price.toLocaleString("en-PH")}.00
              </strong>
            </div>

            <div>
              <span>Completed-order fee</span>
              <strong>{plan.fee}%</strong>
            </div>

            <div>
              <span>Billing frequency</span>
              <strong>{plan.billing}</strong>
            </div>
          </div>

          <div className="included-features">
            <h3>Included Features</h3>

            <div className="features-list">
              {features.map((feature, index) => (
                <div className="feature-item" key={index}>
                  <CheckCircle size={16} />
                  <span>{feature}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="plan-note">
            <ShieldCheck size={19} />

            <div>
              <strong>FoodHub Pricing Policy</strong>
              <p>
                Cancelled and rejected orders are excluded from
                transaction fees. The {plan.fee}% fee applies only
                after the merchant confirms that an order is completed.
                Delivery charges and tips are excluded.
              </p>
            </div>
          </div>
        </div>

        <div className="pricing-rules-card">
          <h2>Billing Rules</h2>

          <p className="rules-description">
            Current platform billing configuration.
          </p>

          <div className="rule-item">
            <span>Payment Method</span>
            <strong>GCash</strong>
          </div>

          <div className="rule-item">
            <span>Payment Verification</span>
            <strong>Manual Admin Review</strong>
          </div>

          <div className="rule-item">
            <span>Grace Period</span>
            <strong>{settings.gracePeriod} Days</strong>
          </div>

          <div className="rule-item">
            <span>Invoice Schedule</span>
            <strong>Monthly</strong>
          </div>

          <div className="rule-item">
            <span>Transaction Fee Basis</span>
            <strong>Eligible Food Subtotal</strong>
          </div>

          <div className="rule-item">
            <span>Delivery Fee</span>
            <strong>Excluded</strong>
          </div>

          <div className="rule-item">
            <span>Tips</span>
            <strong>Excluded</strong>
          </div>

          <div className="pricing-delivery-section">
            <div className="delivery-heading">
              <Truck size={19} />
              <strong>Delivery Fee Distribution</strong>
            </div>

            <div className="rule-item">
              <span>Rider Share</span>
              <strong>{riderShare}%</strong>
            </div>

            <div className="rule-item">
              <span>FoodHub Share</span>
              <strong>{foodhubShare}%</strong>
            </div>

            <div className="delivery-progress">
              <div
                className="delivery-rider-progress"
                style={{ width: `${riderShare}%` }}
              />
              <div
                className="delivery-foodhub-progress"
                style={{ width: `${foodhubShare}%` }}
              />
            </div>

            <div className="delivery-total">
              <span>Total Distribution</span>
              <strong
                style={{
                  color: totalShare === 100 ? "#16a34a" : "#dc2626",
                }}
              >
                {totalShare}%
              </strong>
            </div>

            {totalShare !== 100 && (
              <p className="delivery-warning">
                Warning: Delivery distribution must total 100%.
              </p>
            )}
          </div>

          <div className="rules-notice">
            These values are loaded from the saved System Settings.
            They are currently stored in this browser's local storage.
            A secure backend connection is still required for
            production-wide pricing management.
          </div>
        </div>
      </div>
    </div>
  );
}

export default PlansPricing;
