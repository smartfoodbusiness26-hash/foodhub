-- FoodHub hybrid billing for Cloudflare D1 / SQLite.
-- All monetary amounts are integer PHP centavos. 1% = 100 basis points.
-- Billing cycle calculations and calendar dates are handled in Asia/Manila by the server.

CREATE TABLE IF NOT EXISTS billing_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  monthly_price_minor INTEGER NOT NULL CHECK (monthly_price_minor >= 0),
  transaction_fee_bps INTEGER NOT NULL CHECK (transaction_fee_bps BETWEEN 0 AND 10000),
  currency TEXT NOT NULL DEFAULT 'PHP',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO billing_plans (id,name,monthly_price_minor,transaction_fee_bps,currency,is_active)
VALUES ('hybrid_v1','FoodHub Hybrid',19900,100,'PHP',1);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  plan_id TEXT NOT NULL REFERENCES billing_plans(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('pending','awaiting_verification','active','payment_due','past_due','suspended','cancelled')),
  activated_at TEXT,
  anchor_day INTEGER CHECK (anchor_day BETWEEN 1 AND 31),
  current_period_start TEXT,
  current_period_end TEXT,
  grace_period_days INTEGER NOT NULL DEFAULT 5 CHECK (grace_period_days BETWEEN 0 AND 30),
  suspended_at TEXT,
  cancelled_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_tenant_status ON subscriptions(tenant_id,status);

CREATE TABLE IF NOT EXISTS billing_periods (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE RESTRICT,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open','closed','invoiced')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (subscription_id,period_start),
  CHECK (period_end > period_start)
);
CREATE INDEX IF NOT EXISTS idx_billing_periods_tenant ON billing_periods(tenant_id,period_start);

CREATE TABLE IF NOT EXISTS transaction_fees (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  order_id TEXT NOT NULL UNIQUE,
  billing_period_id TEXT NOT NULL REFERENCES billing_periods(id) ON DELETE RESTRICT,
  eligible_amount_minor INTEGER NOT NULL CHECK (eligible_amount_minor >= 0),
  fee_rate_bps INTEGER NOT NULL CHECK (fee_rate_bps BETWEEN 0 AND 10000),
  fee_amount_minor INTEGER NOT NULL CHECK (fee_amount_minor >= 0),
  status TEXT NOT NULL CHECK (status IN ('accrued','invoiced','credited','void')),
  completed_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id, tenant_id) REFERENCES orders(id, tenant_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_transaction_fees_period_status ON transaction_fees(billing_period_id,status);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL UNIQUE,
  billing_period_start TEXT NOT NULL,
  billing_period_end TEXT NOT NULL,
  issued_at TEXT NOT NULL,
  due_at TEXT NOT NULL,
  grace_period_ends_at TEXT NOT NULL,
  subscription_amount_minor INTEGER NOT NULL DEFAULT 0 CHECK (subscription_amount_minor >= 0),
  transaction_fees_minor INTEGER NOT NULL DEFAULT 0 CHECK (transaction_fees_minor >= 0),
  adjustments_minor INTEGER NOT NULL DEFAULT 0,
  total_minor INTEGER NOT NULL CHECK (total_minor >= 0),
  status TEXT NOT NULL CHECK (status IN ('unpaid','paid','overdue','void')),
  paid_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (subscription_id,billing_period_start),
  CHECK (billing_period_end > billing_period_start)
);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant_status ON invoices(tenant_id,status,due_at);

CREATE TABLE IF NOT EXISTS invoice_items (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  item_type TEXT NOT NULL CHECK (item_type IN ('subscription','transaction_fee','adjustment')),
  description TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  transaction_fee_id TEXT REFERENCES transaction_fees(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoice_item_fee_once
  ON invoice_items(transaction_fee_id) WHERE transaction_fee_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS payment_submissions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
  payment_method TEXT NOT NULL DEFAULT 'gcash' CHECK (payment_method = 'gcash'),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  reference_number TEXT NOT NULL,
  receipt_object_key TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending','approved','rejected')),
  submitted_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (payment_method,reference_number)
);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_review ON payment_submissions(status,submitted_at);

CREATE TABLE IF NOT EXISTS payment_verifications (
  id TEXT PRIMARY KEY,
  payment_submission_id TEXT NOT NULL REFERENCES payment_submissions(id) ON DELETE RESTRICT,
  admin_user_id TEXT NOT NULL REFERENCES platform_admins(user_id) ON DELETE RESTRICT,
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected')),
  reason TEXT,
  verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS billing_adjustments (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  invoice_id TEXT REFERENCES invoices(id) ON DELETE RESTRICT,
  transaction_fee_id TEXT REFERENCES transaction_fees(id) ON DELETE RESTRICT,
  amount_minor INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES platform_admins(user_id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (invoice_id IS NOT NULL OR transaction_fee_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS billing_audit_logs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT REFERENCES tenants(id) ON DELETE RESTRICT,
  actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_billing_audit_tenant_created ON billing_audit_logs(tenant_id,created_at DESC);

CREATE TABLE IF NOT EXISTS billing_payment_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payment_method TEXT NOT NULL DEFAULT 'gcash' CHECK (payment_method = 'gcash'),
  account_holder_display TEXT,
  gcash_mobile_number TEXT,
  payment_instructions TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by TEXT REFERENCES platform_admins(user_id) ON DELETE RESTRICT
);
INSERT OR IGNORE INTO billing_payment_settings (id,payment_method) VALUES (1,'gcash');

-- Production service requirements:
-- * Derive tenant_id from the authenticated session, never from browser input.
-- * On merchant completion, validate tenant + order state and insert exactly one fee atomically.
-- * Calculate 1% from eligible_subtotal_minor; delivery fee and tip are excluded.
-- * Rider delivery status 'delivered' does not itself trigger a fee; merchant completion does.
-- * Invoice generation and GCash approval must be idempotent and audited.
-- * Check the actual GCash transaction before approval; a receipt image alone is not proof.
-- * Suspend storefront ordering only after the five-day grace period; retain billing access.
-- * Keep receipt objects private in R2 and issue short-lived authorized access URLs.
