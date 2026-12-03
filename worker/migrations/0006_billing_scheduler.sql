-- A non-login service identity lets scheduled invoice generation use the same
-- required billing audit trail as human billing actions.
INSERT OR IGNORE INTO users (id, email, password_hash, full_name, account_status)
VALUES (
  '00000000-0000-4000-8000-000000000006',
  'billing-scheduler@foodhub.invalid',
  'disabled',
  'FoodHub Billing Scheduler',
  'locked'
);
