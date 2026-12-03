-- Local-only fixture data. Never apply this file to a remote or production D1 database.
INSERT INTO tenants (id, name, slug, status) VALUES
  ('10000000-0000-4000-8000-000000000001', 'The Hungry Fork', 'the-hungry-fork', 'active')
ON CONFLICT(id) DO UPDATE SET name = excluded.name, slug = excluded.slug, status = excluded.status;

INSERT INTO users (id, email, password_hash, full_name, phone, account_status) VALUES
  ('20000000-0000-4000-8000-000000000001', 'admin@foodhub.com', 'pbkdf2-sha256$310000$foodhub-local-admin-v1$72e0af0ecded603932239e4e8a99c234e0a9a7a78526228f931c9f033d8c7ba2', 'Local FoodHub Admin', '09170000001', 'active'),
  ('20000000-0000-4000-8000-000000000002', 'merchant@foodhub.com', 'pbkdf2-sha256$310000$foodhub-local-merchant-v1$a1230376c9966b22b2977b1be11cb4b84d45f73c66fa15e8c98f0a7336692121', 'Local Restaurant Owner', '09170000002', 'active'),
  ('20000000-0000-4000-8000-000000000003', 'rider@foodhub.com', 'pbkdf2-sha256$310000$foodhub-local-rider-v1$0b867753ae611682c6c6b4fd1871b496d3c112186b16c666b8772502fadaf75a', 'Local Delivery Rider', '09170000003', 'active'),
  ('20000000-0000-4000-8000-000000000004', 'customer@foodhub.com', 'pbkdf2-sha256$310000$foodhub-local-customer-v1$c8009340576c6033291e2e534598b8a1da4c79562a02cad8b6f16a6cdb3e9bb1', 'Local Demo Customer', '09170000004', 'active')
ON CONFLICT(id) DO UPDATE SET email = excluded.email, password_hash = excluded.password_hash, full_name = excluded.full_name, phone = excluded.phone, account_status = excluded.account_status;

INSERT INTO platform_admins (user_id, admin_role) VALUES ('20000000-0000-4000-8000-000000000001', 'super_admin')
ON CONFLICT(user_id) DO UPDATE SET admin_role = excluded.admin_role;

INSERT INTO tenant_memberships (tenant_id, user_id, role, membership_status) VALUES
  ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'owner', 'active')
ON CONFLICT(tenant_id, user_id) DO UPDATE SET role = excluded.role, membership_status = excluded.membership_status;

INSERT INTO rider_profiles (id, tenant_id, user_id, rider_status, vehicle_type) VALUES
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', 'active', 'Motorcycle')
ON CONFLICT(id) DO UPDATE SET rider_status = excluded.rider_status, vehicle_type = excluded.vehicle_type;

INSERT INTO store_settings (tenant_id, description, address, latitude, longitude, ordering_enabled, accepts_pickup, accepts_merchant_delivery)
VALUES ('10000000-0000-4000-8000-000000000001', 'Local FoodHub ordering demo store', 'Labason, Zamboanga del Norte', 8.0697, 122.5214, 1, 1, 1)
ON CONFLICT(tenant_id) DO UPDATE SET ordering_enabled = 1, accepts_merchant_delivery = 1;

-- Broad period fixture exists only to exercise fee accrual in local development.
INSERT INTO subscriptions (id, tenant_id, plan_id, status, activated_at, anchor_day, current_period_start, current_period_end, grace_period_days)
VALUES ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'hybrid_v1', 'active', '2020-01-01T00:00:00.000Z', 1, '2020-01-01', '2099-01-01', 5)
ON CONFLICT(id) DO UPDATE SET status = 'active', plan_id = excluded.plan_id, current_period_start = excluded.current_period_start, current_period_end = excluded.current_period_end;

INSERT INTO billing_periods (id, tenant_id, subscription_id, period_start, period_end, status)
VALUES ('70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', '2020-01-01', '2099-01-01', 'open')
ON CONFLICT(id) DO UPDATE SET status = 'open', period_start = excluded.period_start, period_end = excluded.period_end;

INSERT INTO categories (id, tenant_id, name, sort_order, is_active) VALUES
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Burgers', 1, 1),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Rice Meals', 2, 1),
  ('40000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'Snacks', 3, 1),
  ('40000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'Drinks', 4, 1)
ON CONFLICT(id) DO UPDATE SET name = excluded.name, sort_order = excluded.sort_order, is_active = excluded.is_active;

INSERT INTO products (id, tenant_id, category_id, name, description, price_minor, is_available, sort_order) VALUES
  ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Classic Chicken Burger', 'Juicy chicken patty with fresh lettuce and special sauce.', 15000, 1, 1),
  ('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Beef Burger', 'Grilled beef patty with cheese and fresh vegetables.', 18000, 1, 2),
  ('50000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'Chicken Rice Meal', 'Savory chicken served with freshly cooked rice.', 22000, 1, 1),
  ('50000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', 'Pork Sisig', 'Filipino-style sizzling pork sisig.', 19000, 1, 2),
  ('50000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000003', 'French Fries', 'Golden and crispy potato fries.', 10000, 1, 1),
  ('50000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000004', 'Iced Tea', 'Refreshing chilled iced tea.', 5000, 1, 1)
ON CONFLICT(id) DO UPDATE SET category_id = excluded.category_id, name = excluded.name, description = excluded.description, price_minor = excluded.price_minor, is_available = excluded.is_available, sort_order = excluded.sort_order;
