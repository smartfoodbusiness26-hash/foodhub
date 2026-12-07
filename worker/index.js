import { createPostgresDatabase } from "./postgres.js";

const SESSION_DAYS = 14;
const COOKIE_NAME = "foodhub_session";

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "same-origin",
      ...headers,
    },
  });

const error = (message, status) => json({ error: message }, status);
const uuid = () => crypto.randomUUID();
const encoder = new TextEncoder();
const toHex = (bytes) => [...new Uint8Array(bytes)].map((value) => value.toString(16).padStart(2, "0")).join("");

async function digest(value) {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

function supabaseBucketUrl(env) {
  const base = String(env.SUPABASE_URL || "").replace(/\/+$/, "");
  const bucket = String(env.SUPABASE_STORAGE_BUCKET || "foodhub-private-uploads");
  if (!base || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Supabase Storage is not configured.");
  const origin = new URL(base);
  if (origin.protocol !== "https:") throw new Error("Supabase Storage URL must use HTTPS.");
  return `${base}/storage/v1/object/${encodeURIComponent(bucket)}`;
}

function supabaseObjectUrl(env, key) {
  const objectPath = key.split("/").map(encodeURIComponent).join("/");
  return `${supabaseBucketUrl(env)}/${objectPath}`;
}

function supabaseStorageHeaders(env, extra = {}) {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: key, ...extra };
  // New Supabase secret keys are API keys, not JWT bearer tokens.
  if (!key.startsWith("sb_secret_")) headers.authorization = `Bearer ${key}`;
  return headers;
}

async function putPrivateObject(env, key, body, contentType) {
  const response = await fetch(supabaseObjectUrl(env, key), {
    method: "POST",
    headers: supabaseStorageHeaders(env, {
      "content-type": contentType || "application/octet-stream",
      "x-upsert": "false",
    }),
    body,
  });
  if (!response.ok) throw new Error(`Supabase Storage upload failed (${response.status}).`);
}

async function getPrivateObject(env, key) {
  const response = await fetch(supabaseObjectUrl(env, key), {
    headers: supabaseStorageHeaders(env),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Supabase Storage download failed (${response.status}).`);
  return { body: response.body, httpMetadata: { contentType: response.headers.get("content-type") } };
}

async function deletePrivateObject(env, key) {
  const response = await fetch(supabaseBucketUrl(env), {
    method: "DELETE",
    headers: supabaseStorageHeaders(env, {
      "content-type": "application/json",
    }),
    body: JSON.stringify({ prefixes: [key] }),
  });
  if (!response.ok && response.status !== 404) throw new Error(`Supabase Storage delete failed (${response.status}).`);
}

function cookieValue(request, name) {
  const cookieHeader = request.headers.get("cookie") || "";
  const pair = cookieHeader.split(";").map((item) => item.trim()).find((item) => item.startsWith(`${name}=`));
  if (!pair) return null;
  try { return decodeURIComponent(pair.slice(name.length + 1)); } catch { return null; }
}

function sameOriginMutation(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const candidate = new URL(origin);
    const allowed = String(env.APP_ORIGIN || new URL(request.url).origin).split(",").map((value) => value.trim());
    if (allowed.includes(candidate.origin)) return true;
    const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
    return localHosts.has(candidate.hostname) && localHosts.has(new URL(request.url).hostname);
  } catch {
    return false;
  }
}

async function authenticate(request, env) {
  const token = cookieValue(request, COOKIE_NAME);
  if (!token) return null;
  const tokenHash = await digest(token);
  return env.DB.prepare(`
    SELECT u.id, u.email, u.full_name, u.account_status,
      CASE WHEN pa.user_id IS NOT NULL THEN 'admin'
           WHEN rp.user_id IS NOT NULL THEN 'rider'
           WHEN tm.role IS NOT NULL THEN 'merchant'
           ELSE 'customer' END AS role,
      COALESCE(tm.tenant_id, rp.tenant_id) AS tenant_id
    FROM user_sessions s JOIN users u ON u.id = s.user_id
    LEFT JOIN platform_admins pa ON pa.user_id = u.id
    LEFT JOIN rider_profiles rp ON rp.user_id = u.id
    LEFT JOIN tenant_memberships tm ON tm.user_id = u.id AND tm.membership_status = 'active'
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.account_status = 'active'
    LIMIT 1
  `).bind(tokenHash, new Date().toISOString()).first();
}

async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}

const CUSTOMER_STATUS = {
  new: "Pending Confirmation",
  accepted: "Confirmed",
  preparing: "Preparing",
  ready_for_pickup: "Ready for Pickup",
  out_for_delivery: "Out for Delivery",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

async function loadOrder(env, orderId, tenantId) {
  const order = await env.DB.prepare(`
    SELECT o.*, t.name AS restaurant_name
    FROM orders o JOIN tenants t ON t.id = o.tenant_id
    WHERE o.id = ? AND o.tenant_id = ?
  `).bind(orderId, tenantId).first();
  if (!order) return null;
  const { results: items } = await env.DB.prepare(`
    SELECT id, product_id, product_name_snapshot AS name,
      unit_price_minor AS price_minor, quantity, line_total_minor
    FROM order_items WHERE order_id = ? AND tenant_id = ?
    ORDER BY id
  `).bind(orderId, tenantId).all();
  const delivery = await env.DB.prepare(`
    SELECT status FROM delivery_assignments WHERE order_id = ? AND tenant_id = ?
    ORDER BY created_at DESC, id DESC LIMIT 1
  `).bind(orderId, tenantId).first();
  const fee = await env.DB.prepare(`
    SELECT id, fee_rate_bps, fee_amount_minor, completed_at, status
    FROM transaction_fees WHERE order_id = ?
  `).bind(orderId).first();
  return { ...order, items, delivery_status: delivery?.status || null, fee: fee || null };
}

function presentOrder(order) {
  const createdAt = order.created_at || new Date().toISOString();
  return {
    id: order.id,
    orderNumber: `FH-${order.order_number}`,
    restaurant: order.restaurant_name,
    status: order.status === "completed"
      ? "Completed"
      : order.delivery_status === "delivered"
        ? "Delivered"
        : order.delivery_status === "picked_up"
          ? "Out for Delivery"
          : CUSTOMER_STATUS[order.status] || order.status,
    createdAt,
    date: createdAt,
    customer: {
      fullName: order.customer_name,
      phone: order.customer_phone,
      address: order.delivery_address_text,
      landmark: order.delivery_landmark || "",
      instructions: order.delivery_instructions || "",
      latitude: order.delivery_latitude,
      longitude: order.delivery_longitude,
    },
    paymentMethod: order.payment_method === "gcash" ? "GCash" : "Cash on Delivery",
    items: (order.items || []).map((item) => ({
      id: item.product_id || item.id,
      name: item.name,
      price: item.price_minor / 100,
      quantity: item.quantity,
    })),
    subtotal: order.eligible_subtotal_minor / 100,
    total: order.total_minor / 100,
    merchantCompletedAt: order.merchant_completed_at || null,
    feeRecorded: Boolean(order.fee),
    transactionFee: order.fee ? order.fee.fee_amount_minor / 100 : null,
    transactionFeeRate: order.fee ? order.fee.fee_rate_bps / 100 : null,
  };
}

function manilaDate(value = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

function addCalendarDays(dateOnly, days) {
  const [year, month, day] = dateOnly.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function nextBillingDate(dateOnly, anchorDay) {
  const [year, month] = dateOnly.split("-").map(Number);
  const firstOfNextMonth = new Date(Date.UTC(year, month, 1));
  const nextYear = firstOfNextMonth.getUTCFullYear();
  const nextMonth = firstOfNextMonth.getUTCMonth();
  const lastDay = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();
  const day = Math.min(Number(anchorDay) || Number(dateOnly.slice(-2)), lastDay);
  return `${nextYear}-${String(nextMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function billingTimestamp(dateOnly) {
  return `${dateOnly}T00:00:00+08:00`;
}

async function createActivationInvoice(env, subscription, start, end, today) {
  const invoiceId = uuid();
  const invoiceNumber = `FH-${subscription.id.replaceAll("-", "").toUpperCase()}-${start.replaceAll("-", "")}`;
  const graceEnd = addCalendarDays(start, subscription.grace_period_days);
  const status = today > graceEnd ? "overdue" : "unpaid";
  const issuedAt = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(`
      INSERT OR IGNORE INTO billing_periods (id, tenant_id, subscription_id, period_start, period_end, status)
      VALUES (?, ?, ?, ?, ?, 'open')
    `).bind(uuid(), subscription.tenant_id, subscription.id, start, end),
    env.DB.prepare(`
      INSERT OR IGNORE INTO invoices (
        id, tenant_id, subscription_id, invoice_number, billing_period_start, billing_period_end,
        issued_at, due_at, grace_period_ends_at, subscription_amount_minor,
        transaction_fees_minor, adjustments_minor, total_minor, status
      ) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, plan.monthly_price_minor, 0, 0,
        plan.monthly_price_minor, ?
        FROM billing_plans plan
        WHERE plan.id = ? AND plan.is_active = 1
          AND EXISTS (SELECT 1 FROM billing_periods p WHERE p.subscription_id = ? AND p.period_start = ? AND p.status = 'open')
    `).bind(invoiceId, subscription.tenant_id, subscription.id, invoiceNumber, start, end,
      issuedAt, billingTimestamp(start), billingTimestamp(graceEnd), status, subscription.plan_id,
      subscription.id, start),
    env.DB.prepare(`
      INSERT INTO invoice_items (id, tenant_id, invoice_id, item_type, description, amount_minor)
      SELECT ?, ?, i.id, 'subscription', 'Monthly FoodHub subscription', i.subscription_amount_minor
      FROM invoices i WHERE i.subscription_id = ? AND i.billing_period_start = ?
        AND NOT EXISTS (SELECT 1 FROM invoice_items it WHERE it.invoice_id = i.id AND it.item_type = 'subscription')
    `).bind(uuid(), subscription.tenant_id, subscription.id, start),
    env.DB.prepare(`
      UPDATE subscriptions SET anchor_day = COALESCE(anchor_day, ?), current_period_start = ?,
        current_period_end = ?, updated_at = ?
      WHERE id = ? AND tenant_id = ? AND status = 'active'
    `).bind(Number(start.slice(-2)), start, end, issuedAt, subscription.id, subscription.tenant_id),
    env.DB.prepare(`
      INSERT INTO billing_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
      SELECT ?, ?, '00000000-0000-4000-8000-000000000006', 'invoice.generated', 'invoice', i.id,
        json_object('periodStart', i.billing_period_start, 'periodEnd', i.billing_period_end, 'totalMinor', i.total_minor), ?
      FROM invoices i WHERE i.subscription_id = ? AND i.billing_period_start = ?
        AND NOT EXISTS (SELECT 1 FROM billing_audit_logs a WHERE a.action = 'invoice.generated' AND a.entity_id = i.id)
    `).bind(uuid(), subscription.tenant_id, issuedAt, subscription.id, start),
  ]);
}

async function rolloverBillingPeriod(env, subscription, currentPeriod, nextStart, nextEnd, today) {
  const invoiceId = uuid();
  const invoiceNumber = `FH-${subscription.id.replaceAll("-", "").toUpperCase()}-${nextStart.replaceAll("-", "")}`;
  const graceEnd = addCalendarDays(nextStart, subscription.grace_period_days);
  const invoiceStatus = today > graceEnd ? "overdue" : "unpaid";
  const issuedAt = new Date().toISOString();
  const statements = [
    env.DB.prepare(`
      INSERT OR IGNORE INTO invoices (
        id, tenant_id, subscription_id, invoice_number, billing_period_start, billing_period_end,
        issued_at, due_at, grace_period_ends_at, subscription_amount_minor,
        transaction_fees_minor, adjustments_minor, total_minor, status
      ) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, plan.monthly_price_minor,
        (SELECT COALESCE(SUM(tf.fee_amount_minor), 0) FROM transaction_fees tf
          WHERE tf.billing_period_id = ? AND tf.status = 'accrued'), 0,
        plan.monthly_price_minor + (SELECT COALESCE(SUM(tf.fee_amount_minor), 0) FROM transaction_fees tf
          WHERE tf.billing_period_id = ? AND tf.status = 'accrued'), ? FROM billing_plans plan
      WHERE plan.id = ? AND plan.is_active = 1
        AND EXISTS (SELECT 1 FROM billing_periods p WHERE p.id = ? AND p.status = 'open')
        AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.subscription_id = ? AND i.billing_period_start = ?)
    `).bind(invoiceId, subscription.tenant_id, subscription.id, invoiceNumber, nextStart, nextEnd,
      issuedAt, billingTimestamp(nextStart), billingTimestamp(graceEnd), currentPeriod.id,
      currentPeriod.id, invoiceStatus, subscription.plan_id, currentPeriod.id, subscription.id, nextStart),
    env.DB.prepare(`
      INSERT INTO invoice_items (id, tenant_id, invoice_id, item_type, description, amount_minor)
      SELECT ?, ?, i.id, 'subscription', 'Monthly FoodHub subscription', i.subscription_amount_minor
      FROM invoices i WHERE i.subscription_id = ? AND i.billing_period_start = ?
        AND NOT EXISTS (SELECT 1 FROM invoice_items it WHERE it.invoice_id = i.id AND it.item_type = 'subscription')
    `).bind(uuid(), subscription.tenant_id, subscription.id, nextStart),
    env.DB.prepare(`
      INSERT OR IGNORE INTO invoice_items (id, tenant_id, invoice_id, item_type, description, amount_minor, transaction_fee_id)
      SELECT lower(hex(randomblob(16))), ?, i.id, 'transaction_fee',
        '1% completed order fee', tf.fee_amount_minor, tf.id
      FROM transaction_fees tf JOIN invoices i ON i.subscription_id = ? AND i.billing_period_start = ?
      WHERE tf.billing_period_id = ? AND tf.status = 'accrued'
    `).bind(subscription.tenant_id, subscription.id, nextStart, currentPeriod.id),
    env.DB.prepare(`
      UPDATE transaction_fees SET status = 'invoiced'
      WHERE billing_period_id = ? AND status = 'accrued'
        AND EXISTS (SELECT 1 FROM invoice_items ii WHERE ii.transaction_fee_id = transaction_fees.id)
    `).bind(currentPeriod.id),
    env.DB.prepare("UPDATE billing_periods SET status = 'invoiced' WHERE id = ? AND status = 'open'")
      .bind(currentPeriod.id),
    env.DB.prepare(`
      INSERT OR IGNORE INTO billing_periods (id, tenant_id, subscription_id, period_start, period_end, status)
      VALUES (?, ?, ?, ?, ?, 'open')
    `).bind(uuid(), subscription.tenant_id, subscription.id, nextStart, nextEnd),
    env.DB.prepare(`
      UPDATE subscriptions SET current_period_start = ?, current_period_end = ?, updated_at = ?
      WHERE id = ? AND tenant_id = ? AND status = 'active'
    `).bind(nextStart, nextEnd, issuedAt, subscription.id, subscription.tenant_id),
    env.DB.prepare(`
      INSERT INTO billing_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
      SELECT ?, ?, '00000000-0000-4000-8000-000000000006', 'invoice.generated', 'invoice', i.id,
        json_object('periodStart', i.billing_period_start, 'periodEnd', i.billing_period_end, 'transactionFeesMinor', i.transaction_fees_minor, 'totalMinor', i.total_minor), ?
      FROM invoices i WHERE i.subscription_id = ? AND i.billing_period_start = ?
        AND EXISTS (SELECT 1 FROM billing_periods p WHERE p.subscription_id = i.subscription_id AND p.period_start = ? AND p.status = 'open')
        AND NOT EXISTS (SELECT 1 FROM billing_audit_logs a WHERE a.action = 'invoice.generated' AND a.entity_id = i.id)
    `).bind(uuid(), subscription.tenant_id, issuedAt, subscription.id, nextStart, nextStart),
  ];
  await env.DB.batch(statements);
}

async function processBillingCycles(env, today = manilaDate()) {
  const { results: subscriptions } = await env.DB.prepare(`
    SELECT s.id, s.tenant_id, s.plan_id, s.activated_at, s.anchor_day,
      s.current_period_start, s.current_period_end, s.grace_period_days
    FROM subscriptions s JOIN billing_plans plan ON plan.id = s.plan_id AND plan.is_active = 1
    WHERE s.status = 'active' AND s.activated_at IS NOT NULL
    ORDER BY s.tenant_id, s.created_at
  `).all();
  let generated = 0;
  for (const subscription of subscriptions) {
    let period = await env.DB.prepare(`
      SELECT id, period_start, period_end FROM billing_periods
      WHERE subscription_id = ? AND status = 'open' ORDER BY period_start DESC LIMIT 1
    `).bind(subscription.id).first();

    if (!period) {
      const start = subscription.current_period_start || manilaDate(new Date(subscription.activated_at));
      if (start > today) continue;
      const end = subscription.current_period_end || nextBillingDate(start, subscription.anchor_day || start.slice(-2));
      await createActivationInvoice(env, subscription, start, end, today);
      generated += 1;
      period = await env.DB.prepare(`
        SELECT id, period_start, period_end FROM billing_periods
        WHERE subscription_id = ? AND status = 'open' ORDER BY period_start DESC LIMIT 1
      `).bind(subscription.id).first();
    }

    let guard = 0;
    while (period && period.period_end <= today && guard < 120) {
      const start = period.period_end;
      const end = nextBillingDate(start, subscription.anchor_day || start.slice(-2));
      await rolloverBillingPeriod(env, subscription, period, start, end, today);
      generated += 1;
      guard += 1;
      period = await env.DB.prepare(`
        SELECT id, period_start, period_end FROM billing_periods
        WHERE subscription_id = ? AND status = 'open' ORDER BY period_start DESC LIMIT 1
      `).bind(subscription.id).first();
    }
  }
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE invoices SET status = 'overdue' WHERE status = 'unpaid' AND grace_period_ends_at < ?").bind(now),
    env.DB.prepare(`
      UPDATE subscriptions SET status = 'suspended', suspended_at = COALESCE(suspended_at, ?), updated_at = ?
      WHERE status IN ('active','payment_due','past_due')
        AND EXISTS (SELECT 1 FROM invoices i WHERE i.subscription_id = subscriptions.id AND i.status = 'overdue')
    `).bind(now, now),
    env.DB.prepare(`
      INSERT INTO billing_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      SELECT lower(hex(randomblob(16))), s.tenant_id, '00000000-0000-4000-8000-000000000006',
        'subscription.suspended', 'subscription', s.id, json_object('reason','invoice_grace_period_expired'), ?
      FROM subscriptions s WHERE s.status = 'suspended' AND s.updated_at = ?
    `).bind(now, now),
  ]);
  return { processedSubscriptions: subscriptions.length, generatedInvoices: generated };
}

async function merchantBilling(env, user) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const tenant = await env.DB.prepare("SELECT status FROM tenants WHERE id = ?").bind(user.tenant_id).first();
  const subscription = await env.DB.prepare(`
    SELECT s.id, s.status, s.activated_at, s.anchor_day, s.current_period_start,
      s.current_period_end, s.grace_period_days, plan.name AS plan_name,
      plan.monthly_price_minor, plan.transaction_fee_bps
    FROM subscriptions s JOIN billing_plans plan ON plan.id = s.plan_id
    WHERE s.tenant_id = ? ORDER BY s.created_at DESC LIMIT 1
  `).bind(user.tenant_id).first();
  const paymentSettings = await env.DB.prepare(`
    SELECT account_holder_display, gcash_mobile_number, payment_instructions
    FROM billing_payment_settings WHERE id = 1
  `).first();
  const { results: invoices } = await env.DB.prepare(`
    SELECT id, invoice_number, billing_period_start, billing_period_end, issued_at,
      due_at, grace_period_ends_at, subscription_amount_minor, transaction_fees_minor,
      adjustments_minor, total_minor, status, paid_at
    FROM invoices WHERE tenant_id = ? ORDER BY billing_period_start DESC LIMIT 24
  `).bind(user.tenant_id).all();
  const withItems = [];
  for (const invoice of invoices) {
    const { results: items } = await env.DB.prepare(`
      SELECT item_type, description, amount_minor FROM invoice_items
      WHERE invoice_id = ? AND tenant_id = ? ORDER BY id
    `).bind(invoice.id, user.tenant_id).all();
    const payment = await env.DB.prepare(`
      SELECT ps.id, ps.amount_minor, ps.reference_number, ps.payment_date,
        ps.status, ps.submitted_at, verification.reason AS rejection_reason
      FROM payment_submissions ps
      LEFT JOIN payment_verifications verification ON verification.payment_submission_id = ps.id
      WHERE ps.invoice_id = ? AND ps.tenant_id = ?
      ORDER BY ps.submitted_at DESC LIMIT 1
    `).bind(invoice.id, user.tenant_id).first();
    withItems.push({ ...invoice, items, payment: payment ? {
      ...payment,
      receiptUrl: `/api/merchant/billing/payments/${payment.id}/receipt`,
    } : null });
  }
  return json({ subscription: subscription || null, tenantStatus: tenant?.status || null, paymentSettings: paymentSettings || null, invoices: withItems });
}

async function adminBillingSettings(request, env, user, update = false) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  if (!update) {
    const settings = await env.DB.prepare(`
      SELECT account_holder_display, gcash_mobile_number, payment_instructions
      FROM billing_payment_settings WHERE id = 1
    `).first();
    return json({ settings: settings || { account_holder_display: "", gcash_mobile_number: "", payment_instructions: "" } });
  }
  const body = await readJson(request);
  const holder = typeof body?.account_holder_display === "string" ? body.account_holder_display.trim() : "";
  const number = typeof body?.gcash_mobile_number === "string" ? body.gcash_mobile_number.trim() : "";
  const instructions = typeof body?.payment_instructions === "string" ? body.payment_instructions.trim() : "";
  if (holder.length > 120 || number.length > 30 || instructions.length > 1000) return error("GCash settings exceed the allowed length.", 400);
  if (number && !/^[+0-9 ()-]{7,30}$/.test(number)) return error("Enter a valid GCash mobile number.", 400);
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(`
      UPDATE billing_payment_settings SET account_holder_display = ?, gcash_mobile_number = ?,
        payment_instructions = ?, updated_at = ?, updated_by = ? WHERE id = 1
    `).bind(holder || null, number || null, instructions || null, now, user.id),
    env.DB.prepare(`
      INSERT INTO billing_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
      VALUES (?, NULL, ?, 'billing.payment_settings_updated', 'billing_payment_settings', '1', ?, ?)
    `).bind(uuid(), user.id, JSON.stringify({ gcashNumberChanged: Boolean(number) }), now),
  ]);
  return json({ ok: true });
}

async function adminSubscriptions(env, user) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  const { results } = await env.DB.prepare(`
    SELECT t.id AS tenant_id, t.name AS restaurant, t.slug, t.status AS tenant_status,
      s.id AS subscription_id, s.status AS subscription_status, s.activated_at,
      s.anchor_day, s.current_period_start, s.current_period_end,
      plan.name AS plan_name, plan.monthly_price_minor, plan.transaction_fee_bps,
      (SELECT COUNT(*) FROM invoices i WHERE i.subscription_id = s.id AND i.status IN ('unpaid','overdue')) AS unpaid_invoice_count,
      (SELECT i.id FROM invoices i WHERE i.subscription_id = s.id AND i.status IN ('unpaid','overdue') ORDER BY i.billing_period_start DESC LIMIT 1) AS latest_invoice_id,
      (SELECT i.invoice_number FROM invoices i WHERE i.subscription_id = s.id AND i.status IN ('unpaid','overdue') ORDER BY i.billing_period_start DESC LIMIT 1) AS latest_invoice_number,
      (SELECT i.total_minor FROM invoices i WHERE i.subscription_id = s.id AND i.status IN ('unpaid','overdue') ORDER BY i.billing_period_start DESC LIMIT 1) AS latest_invoice_total_minor
    FROM tenants t
    LEFT JOIN subscriptions s ON s.id = (
      SELECT recent.id FROM subscriptions recent WHERE recent.tenant_id = t.id
      ORDER BY recent.created_at DESC LIMIT 1
    )
    LEFT JOIN billing_plans plan ON plan.id = s.plan_id
    ORDER BY t.name
  `).all();
  return json({ subscriptions: results });
}

async function adminInvoices(env, user) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  const { results } = await env.DB.prepare(`
    SELECT i.id,i.tenant_id,i.invoice_number,i.billing_period_start,i.billing_period_end,
      i.due_at,i.total_minor,i.adjustments_minor,i.status,t.name AS restaurant,
      EXISTS (SELECT 1 FROM payment_submissions ps WHERE ps.invoice_id = i.id AND ps.status = 'pending') AS has_pending_payment
    FROM invoices i JOIN tenants t ON t.id = i.tenant_id
    ORDER BY i.created_at DESC LIMIT 200
  `).all();
  return json({ invoices: results });
}

async function adjustInvoice(request, env, user, invoiceId) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  const body = await readJson(request);
  const amountMinor = Number(body?.amountMinor);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!Number.isSafeInteger(amountMinor) || amountMinor === 0 || Math.abs(amountMinor) > 10000000) return error("Enter a non-zero adjustment amount up to ₱100,000.", 400);
  if (reason.length < 3 || reason.length > 500) return error("Enter an adjustment reason between 3 and 500 characters.", 400);
  const invoice = await env.DB.prepare(`SELECT tenant_id,total_minor,adjustments_minor,status FROM invoices WHERE id = ?`)
    .bind(invoiceId).first();
  if (!invoice || !["unpaid", "overdue"].includes(invoice.status)) return error("Only unpaid invoices can be adjusted.", 409);
  const pending = await env.DB.prepare("SELECT id FROM payment_submissions WHERE invoice_id = ? AND status = 'pending'")
    .bind(invoiceId).first();
  if (pending) return error("This invoice has a payment awaiting review. Review it before changing the invoice total.", 409);
  if (invoice.total_minor + amountMinor < 0) return error("The adjustment cannot make the invoice total negative.", 400);
  const adjustmentId = uuid();
  const invoiceItemId = uuid();
  const now = new Date().toISOString();
  const result = await env.DB.batch([
    env.DB.prepare(`
      UPDATE invoices SET adjustments_minor = adjustments_minor + ?, total_minor = total_minor + ?
      WHERE id = ? AND status IN ('unpaid','overdue') AND total_minor = ? AND adjustments_minor = ?
        AND total_minor + ? >= 0
        AND NOT EXISTS (SELECT 1 FROM payment_submissions ps WHERE ps.invoice_id = invoices.id AND ps.status = 'pending')
    `).bind(amountMinor, amountMinor, invoiceId, invoice.total_minor, invoice.adjustments_minor, amountMinor),
    env.DB.prepare(`
      INSERT INTO billing_adjustments (id,tenant_id,invoice_id,amount_minor,reason,created_by,created_at)
      SELECT ?, ?, i.id, ?, ?, ?, ? FROM invoices i
      WHERE i.id = ? AND i.total_minor = ? AND i.adjustments_minor = ?
    `).bind(adjustmentId, invoice.tenant_id, amountMinor, reason, user.id, now, invoiceId,
      invoice.total_minor + amountMinor, invoice.adjustments_minor + amountMinor),
    env.DB.prepare(`
      INSERT INTO invoice_items (id,tenant_id,invoice_id,item_type,description,amount_minor)
      SELECT ?, ?, invoice_id, 'adjustment', ?, ? FROM billing_adjustments WHERE id = ?
    `).bind(invoiceItemId, invoice.tenant_id, reason, amountMinor, adjustmentId),
    env.DB.prepare(`
      INSERT INTO billing_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      SELECT ?, ?, ?, 'invoice.adjusted', 'invoice', i.id, json_object('adjustmentId',?,'amountMinor',?,'reason',?), ?
      FROM invoices i WHERE i.id = ? AND i.total_minor = ? AND i.adjustments_minor = ?
    `).bind(uuid(), invoice.tenant_id, user.id, adjustmentId, amountMinor, reason, now, invoiceId,
      invoice.total_minor + amountMinor, invoice.adjustments_minor + amountMinor),
  ]);
  if (!result[0].meta.changes) return error("The invoice changed or is no longer adjustable.", 409);
  return json({ ok: true, totalMinor: invoice.total_minor + amountMinor });
}

async function activateTenantSubscription(env, user, tenantId) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  const tenant = await env.DB.prepare("SELECT id, status FROM tenants WHERE id = ?").bind(tenantId).first();
  if (!tenant || tenant.status !== "active") return error("Activate the restaurant record before starting billing.", 409);
  const current = await env.DB.prepare(`
    SELECT id,status FROM subscriptions WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 1
  `).bind(tenantId).first();
  if (current?.status === "active") return error("This restaurant already has an active subscription.", 409);
  const resumable = current?.status !== "cancelled" ? current : null;
  const now = new Date().toISOString();
  const subscriptionId = resumable?.id || uuid();
  const day = Number(manilaDate().slice(-2));
  const statements = resumable ? [
    env.DB.prepare(`
      UPDATE subscriptions SET plan_id = 'hybrid_v1', status = 'active', activated_at = ?, anchor_day = ?,
        current_period_start = NULL, current_period_end = NULL, grace_period_days = 5,
        suspended_at = NULL, cancelled_at = NULL, updated_at = ? WHERE id = ? AND tenant_id = ?
    `).bind(now, day, now, subscriptionId, tenantId),
  ] : [
    env.DB.prepare(`
      INSERT INTO subscriptions (id,tenant_id,plan_id,status,activated_at,anchor_day,grace_period_days,created_at,updated_at)
      VALUES (?,?,'hybrid_v1','active',?,?,5,?,?)
    `).bind(subscriptionId, tenantId, now, day, now, now),
  ];
  statements.push(
    env.DB.prepare(`
      INSERT INTO billing_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      VALUES (?,?,?,'subscription.activated','subscription',?,?,?)
    `).bind(uuid(), tenantId, user.id, subscriptionId, JSON.stringify({ activatedAt: now, anchorDay: day }), now),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      VALUES (?,?,?,'subscription.activated','subscription',?,?,?)
    `).bind(uuid(), tenantId, user.id, subscriptionId, JSON.stringify({ anchorDay: day }), now),
  );
  await env.DB.batch(statements);
  await processBillingCycles(env, manilaDate());
  return json({ ok: true, subscriptionId });
}

async function submitInvoicePayment(request, env, user, invoiceId) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const form = await request.formData();
  const reference = String(form.get("referenceNumber") || "").trim().toUpperCase();
  const paymentDate = String(form.get("paymentDate") || "").trim();
  const file = form.get("receipt");
  const parsedPaymentDate = Date.parse(`${paymentDate}T00:00:00Z`);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(paymentDate)
    && Number.isFinite(parsedPaymentDate)
    && new Date(parsedPaymentDate).toISOString().slice(0, 10) === paymentDate;
  if (!/^[A-Z0-9-]{6,100}$/.test(reference)) return error("Enter a valid GCash reference number.", 400);
  if (!validDate || paymentDate > manilaDate()) return error("Enter a valid payment date that is not in the future.", 400);
  if (!(file instanceof File) || file.size < 1 || file.size > 5 * 1024 * 1024) return error("Upload a receipt image up to 5 MB.", 400);
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return error("Receipt must be a JPEG, PNG, or WebP image.", 400);

  const invoice = await env.DB.prepare(`
    SELECT i.id, i.status, i.total_minor FROM invoices i
    WHERE i.id = ? AND i.tenant_id = ?
  `).bind(invoiceId, user.tenant_id).first();
  if (!invoice) return error("Invoice not found.", 404);
  if (!["unpaid", "overdue"].includes(invoice.status)) return error("This invoice is not available for payment.", 409);
  const pending = await env.DB.prepare(`
    SELECT id FROM payment_submissions WHERE invoice_id = ? AND status = 'pending'
  `).bind(invoiceId).first();
  if (pending) return error("A payment for this invoice is already awaiting verification.", 409);
  const paymentDestination = await env.DB.prepare(`
    SELECT gcash_mobile_number FROM billing_payment_settings WHERE id = 1
  `).first();
  if (!paymentDestination?.gcash_mobile_number) return error("GCash payment details are not configured yet. Please contact FoodHub support.", 409);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const isJpeg = file.type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = file.type === "image/png" && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isWebp = file.type === "image/webp" && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (!isJpeg && !isPng && !isWebp) return error("The uploaded file is not a supported image.", 400);

  const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
  const submissionId = uuid();
  const receiptKey = `${user.tenant_id}/billing-receipts/${submissionId}.${extension}`;
  const now = new Date().toISOString();
  await putPrivateObject(env, receiptKey, bytes, file.type);

  try {
    const result = await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO payment_submissions (
          id, tenant_id, invoice_id, payment_method, amount_minor, reference_number,
          receipt_object_key, status, submitted_by, submitted_at, payment_date
        ) SELECT ?, ?, i.id, 'gcash', i.total_minor, ?, ?, 'pending', ?, ?, ?
        FROM invoices i WHERE i.id = ? AND i.tenant_id = ? AND i.status IN ('unpaid','overdue')
          AND NOT EXISTS (SELECT 1 FROM payment_submissions ps WHERE ps.invoice_id = i.id AND ps.status = 'pending')
      `).bind(submissionId, user.tenant_id, reference, receiptKey, user.id, now, paymentDate, invoiceId, user.tenant_id),
      env.DB.prepare(`
        INSERT INTO billing_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
        SELECT ?, ?, ?, 'payment.submitted', 'payment_submission', id,
          json_object('invoiceId', invoice_id, 'amountMinor', amount_minor, 'referenceNumber', reference_number), ?
        FROM payment_submissions WHERE id = ? AND status = 'pending'
      `).bind(uuid(), user.tenant_id, user.id, now, submissionId),
    ]);
    if (!result[0].meta.changes) {
      await deletePrivateObject(env, receiptKey);
      return error("This invoice changed or already has a pending payment. Refresh and try again.", 409);
    }
  } catch (cause) {
    await deletePrivateObject(env, receiptKey);
    if (String(cause?.message || "").includes("payment_submissions.payment_method, payment_submissions.reference_number")) {
      return error("That GCash reference number has already been submitted.", 409);
    }
    throw cause;
  }
  return json({ submission: { id: submissionId, invoiceId, status: "pending", amountMinor: invoice.total_minor } }, 201);
}

async function adminPaymentSubmissions(env, user) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  const { results } = await env.DB.prepare(`
    SELECT ps.id, ps.tenant_id, ps.invoice_id, ps.amount_minor, ps.reference_number,
      ps.payment_date, ps.status, ps.submitted_at, ps.receipt_object_key,
      i.invoice_number, i.billing_period_start, i.billing_period_end,
      t.name AS restaurant, owner.full_name AS owner,
      verification.reason AS rejection_reason
    FROM payment_submissions ps
    JOIN invoices i ON i.id = ps.invoice_id AND i.tenant_id = ps.tenant_id
    JOIN tenants t ON t.id = ps.tenant_id
    JOIN users owner ON owner.id = ps.submitted_by
    LEFT JOIN payment_verifications verification ON verification.payment_submission_id = ps.id
    ORDER BY CASE ps.status WHEN 'pending' THEN 0 ELSE 1 END, ps.submitted_at DESC
    LIMIT 500
  `).all();
  return json({ payments: results.map((payment) => {
    const safePayment = { ...payment, receiptUrl: `/api/admin/billing/payments/${payment.id}/receipt` };
    delete safePayment.receipt_object_key;
    return safePayment;
  }) });
}

async function verifyInvoicePayment(request, env, user, paymentId) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  const body = await readJson(request);
  const decision = body?.decision;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!['approved', 'rejected'].includes(decision)) return error("Choose approve or reject.", 400);
  if (decision === "rejected" && (reason.length < 3 || reason.length > 500)) return error("Enter a rejection reason between 3 and 500 characters.", 400);
  if (decision === "approved" && body?.confirmedGcashTransaction !== true) {
    return error("Confirm that you independently verified the GCash transaction before approval.", 400);
  }

  const now = new Date().toISOString();
  const result = await env.DB.batch([
    env.DB.prepare(`
      UPDATE payment_submissions SET status = ?
      WHERE id = ? AND status = 'pending'
        AND EXISTS (SELECT 1 FROM invoices i WHERE i.id = payment_submissions.invoice_id
          AND i.tenant_id = payment_submissions.tenant_id AND i.status IN ('unpaid','overdue'))
    `).bind(decision, paymentId),
    env.DB.prepare(`
      INSERT INTO payment_verifications (id, payment_submission_id, admin_user_id, decision, reason, verified_at)
      SELECT ?, id, ?, ?, ?, ? FROM payment_submissions WHERE id = ? AND status = ?
    `).bind(uuid(), user.id, decision, decision === "rejected" ? reason : null, now, paymentId, decision),
    env.DB.prepare(`
      UPDATE invoices SET status = 'paid', paid_at = ?
      WHERE id = (SELECT invoice_id FROM payment_submissions WHERE id = ? AND status = 'approved')
        AND status IN ('unpaid','overdue')
    `).bind(now, paymentId),
    env.DB.prepare(`
      UPDATE subscriptions SET status = 'active', suspended_at = NULL, updated_at = ?
      WHERE id = (SELECT subscription_id FROM invoices WHERE id =
        (SELECT invoice_id FROM payment_submissions WHERE id = ? AND status = 'approved'))
        AND status IN ('payment_due','past_due','suspended')
        AND NOT EXISTS (
          SELECT 1 FROM invoices i WHERE i.subscription_id = subscriptions.id
            AND i.status IN ('unpaid','overdue') AND i.grace_period_ends_at < ?
        )
    `).bind(now, paymentId, now),
    env.DB.prepare(`
      INSERT INTO billing_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
      SELECT ?, tenant_id, ?, ?, 'payment_submission', id,
        json_object('decision', ?, 'invoiceId', invoice_id, 'reason', ?), ?
      FROM payment_submissions WHERE id = ? AND status = ?
    `).bind(uuid(), user.id, `payment.${decision}`, decision, decision === "rejected" ? reason : null, now, paymentId, decision),
  ]);
  if (!result[0].meta.changes) return error("This payment was already reviewed or its invoice is no longer payable.", 409);
  return json({ ok: true, status: decision });
}

async function paymentReceipt(env, user, paymentId) {
  const payment = await env.DB.prepare(`
    SELECT tenant_id, receipt_object_key FROM payment_submissions WHERE id = ?
  `).bind(paymentId).first();
  if (!payment) return error("Receipt not found.", 404);
  if (user.role !== "admin" && !(user.role === "merchant" && user.tenant_id === payment.tenant_id)) {
    return error("Payment receipt access denied.", 403);
  }
  const object = await getPrivateObject(env, payment.receipt_object_key);
  if (!object) return error("Receipt file not found.", 404);
  return new Response(object.body, { headers: {
    "content-type": object.httpMetadata?.contentType || "application/octet-stream",
    "cache-control": "no-store",
    "content-disposition": "inline",
    "x-content-type-options": "nosniff",
  } });
}

function validMenuImage(file, bytes) {
  if (!(file instanceof File) || file.size < 1 || file.size > 5 * 1024 * 1024) return false;
  const jpeg = file.type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = file.type === "image/png" && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const webp = file.type === "image/webp" && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return jpeg || png || webp;
}

async function merchantMenu(env, user) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const [categories, products] = await Promise.all([
    env.DB.prepare("SELECT id, name, sort_order FROM categories WHERE tenant_id = ? AND is_active = 1 ORDER BY sort_order, name").bind(user.tenant_id).all(),
    env.DB.prepare(`
      SELECT p.id, p.name, p.description, p.price_minor, p.is_available, p.image_object_key,
        c.id AS category_id, c.name AS category
      FROM products p JOIN categories c ON c.id = p.category_id AND c.tenant_id = p.tenant_id
      WHERE p.tenant_id = ? AND p.archived_at IS NULL ORDER BY c.sort_order, p.sort_order, p.name
    `).bind(user.tenant_id).all(),
  ]);
  return json({ categories: categories.results, products: products.results.map((product) => ({
    ...product,
    price: product.price_minor / 100,
    available: Boolean(product.is_available),
    imageUrl: product.image_object_key ? `/api/merchant/menu/images/${product.id}` : "",
  })) });
}

function normalizeProduct(body) {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const category = typeof body?.category === "string" ? body.category.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  const priceMinor = Number(body?.priceMinor);
  const imageObjectKey = typeof body?.imageObjectKey === "string" ? body.imageObjectKey : "";
  if (!name || name.length > 120 || !category || category.length > 60 || description.length > 1000) return null;
  if (!Number.isSafeInteger(priceMinor) || priceMinor < 1 || priceMinor > 100000000) return null;
  return { name, category, description, priceMinor, imageObjectKey, available: body?.available !== false };
}

async function saveMerchantProduct(request, env, user, productId = null) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const body = await readJson(request);
  const product = normalizeProduct(body);
  if (!product) return error("Enter a valid product name, category, description, and price.", 400);
  if (product.imageObjectKey && !product.imageObjectKey.startsWith(`${user.tenant_id}/menu/`)) return error("That image does not belong to this restaurant.", 400);
  const now = new Date().toISOString();
  const categoryId = uuid();
  if (!productId) {
    const newId = uuid();
    const result = await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO categories (id, tenant_id, name) VALUES (?, ?, ?)").bind(categoryId, user.tenant_id, product.category),
      env.DB.prepare(`
        INSERT INTO products (id, tenant_id, category_id, name, description, price_minor, image_object_key, is_available)
        SELECT ?, ?, c.id, ?, ?, ?, ?, ? FROM categories c WHERE c.tenant_id = ? AND c.name = ? COLLATE NOCASE
      `).bind(newId, user.tenant_id, product.name, product.description || null, product.priceMinor,
        product.imageObjectKey || null, product.available ? 1 : 0, user.tenant_id, product.category),
      env.DB.prepare(`
        INSERT INTO platform_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
        SELECT ?, ?, ?, 'menu.product_created', 'product', id, ?, ? FROM products WHERE id = ? AND tenant_id = ?
      `).bind(uuid(), user.tenant_id, user.id, JSON.stringify({ name: product.name, category: product.category }), now, newId, user.tenant_id),
    ]);
    if (!result[1].meta.changes) return error("The selected category could not be saved.", 400);
    return json({ ok: true, id: newId }, 201);
  }
  const result = await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO categories (id, tenant_id, name) VALUES (?, ?, ?)").bind(categoryId, user.tenant_id, product.category),
    env.DB.prepare(`
      UPDATE products SET category_id = (SELECT c.id FROM categories c WHERE c.tenant_id = ? AND c.name = ? COLLATE NOCASE),
        name = ?, description = ?, price_minor = ?, image_object_key = ?, is_available = ?, updated_at = ?
      WHERE id = ? AND tenant_id = ? AND archived_at IS NULL
    `).bind(user.tenant_id, product.category, product.name, product.description || null,
      product.priceMinor, product.imageObjectKey || null, product.available ? 1 : 0, now, productId, user.tenant_id),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
      SELECT ?, ?, ?, 'menu.product_updated', 'product', id, ?, ? FROM products WHERE id = ? AND tenant_id = ?
    `).bind(uuid(), user.tenant_id, user.id, JSON.stringify({ name: product.name, category: product.category }), now, productId, user.tenant_id),
  ]);
  if (!result[1].meta.changes) return error("Menu item not found.", 404);
  return json({ ok: true, id: productId });
}

async function archiveMerchantProduct(env, user, productId) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const now = new Date().toISOString();
  const result = await env.DB.batch([
    env.DB.prepare("UPDATE products SET is_available = 0, archived_at = ?, updated_at = ? WHERE id = ? AND tenant_id = ? AND archived_at IS NULL")
      .bind(now, now, productId, user.tenant_id),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, created_at)
      SELECT ?, ?, ?, 'menu.product_archived', 'product', id, ? FROM products WHERE id = ? AND tenant_id = ? AND archived_at = ?
    `).bind(uuid(), user.tenant_id, user.id, now, productId, user.tenant_id, now),
  ]);
  return result[0].meta.changes ? json({ ok: true }) : error("Menu item not found.", 404);
}

async function uploadMenuImage(request, env, user) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const form = await request.formData();
  const file = form.get("image");
  if (!(file instanceof File) || file.size > 5 * 1024 * 1024) return error("Choose an image up to 5 MB.", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!validMenuImage(file, bytes)) return error("Image must be a valid JPEG, PNG, or WebP file.", 400);
  const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
  const key = `${user.tenant_id}/menu/${uuid()}.${extension}`;
  await putPrivateObject(env, key, bytes, file.type);
  return json({ imageObjectKey: key }, 201);
}

async function merchantMenuImage(env, user, productId) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const product = await env.DB.prepare("SELECT image_object_key FROM products WHERE id = ? AND tenant_id = ? AND archived_at IS NULL")
    .bind(productId, user.tenant_id).first();
  if (!product?.image_object_key) return error("Menu image not found.", 404);
  const object = await getPrivateObject(env, product.image_object_key);
  if (!object) return error("Menu image not found.", 404);
  return new Response(object.body, { headers: {
    "content-type": object.httpMetadata?.contentType || "application/octet-stream",
    "cache-control": "private, max-age=300",
    "x-content-type-options": "nosniff",
  } });
}

async function publicMenuImage(env, slug, productId) {
  const row = await env.DB.prepare(`
    SELECT p.image_object_key FROM products p JOIN tenants t ON t.id = p.tenant_id
    WHERE t.slug = ? COLLATE NOCASE AND t.status = 'active' AND p.id = ?
      AND p.is_available = 1 AND p.archived_at IS NULL
  `).bind(slug, productId).first();
  if (!row?.image_object_key) return error("Menu image not found.", 404);
  const object = await getPrivateObject(env, row.image_object_key);
  if (!object) return error("Menu image not found.", 404);
  return new Response(object.body, { headers: {
    "content-type": object.httpMetadata?.contentType || "application/octet-stream",
    "cache-control": "public, max-age=300",
    "x-content-type-options": "nosniff",
  } });
}

async function merchantStoreSettings(env, user, body = null) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  if (body === null) {
    const settings = await env.DB.prepare(`
      SELECT t.name, t.slug, s.description, s.phone, s.address, s.latitude, s.longitude,
        s.ordering_enabled, s.accepts_pickup, s.accepts_merchant_delivery
      FROM tenants t JOIN store_settings s ON s.tenant_id = t.id WHERE t.id = ?
    `).bind(user.tenant_id).first();
    return settings ? json({ settings: {
      ...settings,
      ordering_enabled: Boolean(settings.ordering_enabled),
      accepts_pickup: Boolean(settings.accepts_pickup),
      accepts_merchant_delivery: Boolean(settings.accepts_merchant_delivery),
    } }) : error("Store settings not found.", 404);
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  const latitude = body.latitude === null || body.latitude === "" ? null : Number(body.latitude);
  const longitude = body.longitude === null || body.longitude === "" ? null : Number(body.longitude);
  if (!name || name.length > 120 || description.length > 1000 || phone.length > 30 || address.length > 500) return error("Store details are invalid or too long.", 400);
  if ((latitude === null) !== (longitude === null) || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180))) return error("Enter valid matching map coordinates.", 400);
  const now = new Date().toISOString();
  const result = await env.DB.batch([
    env.DB.prepare("UPDATE tenants SET name = ?, updated_at = ? WHERE id = ?").bind(name, now, user.tenant_id),
    env.DB.prepare(`
      UPDATE store_settings SET description = ?, phone = ?, address = ?, latitude = ?, longitude = ?,
        ordering_enabled = ?, accepts_pickup = ?, accepts_merchant_delivery = ?, updated_at = ? WHERE tenant_id = ?
    `).bind(description || null, phone || null, address || null, latitude, longitude,
      body.ordering_enabled === true ? 1 : 0, body.accepts_pickup === true ? 1 : 0,
      body.accepts_merchant_delivery === true ? 1 : 0, now, user.tenant_id),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
      VALUES (?, ?, ?, 'store.settings_updated', 'tenant', ?, ?, ?)
    `).bind(uuid(), user.tenant_id, user.id, user.tenant_id, JSON.stringify({ name, orderingEnabled: Boolean(body.ordering_enabled) }), now),
  ]);
  if (!result[1].meta.changes) return error("Store settings could not be saved.", 404);
  return json({ ok: true });
}

async function createOrder(request, env, user, slug) {
  if (user.role !== "customer") return error("A customer account is required to order.", 403);
  const body = await readJson(request);
  const requestKey = request.headers.get("idempotency-key") || "";
  if (!/^[\w-]{16,100}$/.test(requestKey)) return error("A valid order request key is required.", 400);
  const customer = body?.customer || {};
  const items = body?.items;
  const latitude = Number(customer.latitude);
  const longitude = Number(customer.longitude);
  if (typeof customer.fullName !== "string" || !customer.fullName.trim() || customer.fullName.trim().length > 120 || typeof customer.phone !== "string" || !/^09\d{9}$/.test(customer.phone) || typeof customer.address !== "string" || !customer.address.trim() || customer.address.trim().length > 500) {
    return error("Please provide your name, valid mobile number, and full delivery address.", 400);
  }
  if (customer.latitude === "" || customer.longitude === "" || customer.latitude == null || customer.longitude == null || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return error("A valid delivery map location is required.", 400);
  }
  if ((customer.landmark && (typeof customer.landmark !== "string" || customer.landmark.length > 250)) || (customer.instructions && (typeof customer.instructions !== "string" || customer.instructions.length > 1000))) return error("Landmark or delivery instructions are too long.", 400);
  if (body.paymentMethod && !["GCash", "COD"].includes(body.paymentMethod)) return error("That payment method is not supported.", 400);
  if (body.paymentMethod === "GCash") return error("GCash checkout is not available yet. Please choose cash on delivery.", 409);
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) return error("Your cart must contain between 1 and 30 items.", 400);
  const normalized = new Map();
  for (const item of items) {
    if (typeof item.productId !== "string" || item.productId.length > 100 || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 30) {
      return error("The cart contains an invalid item or quantity.", 400);
    }
    normalized.set(item.productId, (normalized.get(item.productId) || 0) + item.quantity);
  }
  if ([...normalized.values()].some((quantity) => quantity > 30)) return error("Item quantities cannot exceed 30.", 400);

  const store = await env.DB.prepare(`
    SELECT t.id, t.name, t.status, s.ordering_enabled, s.accepts_merchant_delivery,
      EXISTS (SELECT 1 FROM subscriptions active_sub WHERE active_sub.tenant_id = t.id AND active_sub.status = 'active') AS subscription_active
    FROM tenants t JOIN store_settings s ON s.tenant_id = t.id
    WHERE t.slug = ? COLLATE NOCASE
  `).bind(slug).first();
  if (!store || store.status !== "active") return error("This store is unavailable.", 404);
  if (!store.subscription_active) return error("This store cannot accept orders while its subscription is inactive or suspended.", 409);
  if (!store.ordering_enabled || !store.accepts_merchant_delivery) return error("This store is not accepting delivery orders right now.", 409);

  const existing = await env.DB.prepare(`
    SELECT order_id FROM order_idempotency_keys WHERE user_id = ? AND request_key = ?
  `).bind(user.id, requestKey).first();
  if (existing) {
    const prior = await loadOrder(env, existing.order_id, store.id);
    return prior ? json({ order: presentOrder(prior) }) : error("Saved order could not be loaded.", 500);
  }

  const productIds = [...normalized.keys()];
  const productParams = [store.id, ...productIds];
  const { results: productsFound } = await env.DB.prepare(`
    SELECT id, name, price_minor, is_available FROM products
    WHERE tenant_id = ? AND id IN (${productIds.map(() => "?").join(",")})
  `).bind(...productParams).all();
  if (productsFound.length !== productIds.length || productsFound.some((product) => !product.is_available)) {
    return error("One or more items are no longer available. Refresh the menu and try again.", 409);
  }

  const productMap = new Map(productsFound.map((product) => [product.id, product]));
  const itemRows = productIds.map((productId) => {
    const product = productMap.get(productId);
    const quantity = normalized.get(productId);
    return { id: uuid(), productId, name: product.name, price: product.price_minor, quantity, lineTotal: product.price_minor * quantity };
  });
  const subtotal = itemRows.reduce((sum, item) => sum + item.lineTotal, 0);
  if (!Number.isSafeInteger(subtotal) || subtotal > 100000000) return error("The order total is outside the allowed range.", 400);

  const existingCustomer = await env.DB.prepare(`
    SELECT id FROM customers WHERE tenant_id = ? AND user_id = ? ORDER BY created_at LIMIT 1
  `).bind(store.id, user.id).first();
  const customerId = existingCustomer?.id || uuid();
  const orderId = uuid();
  const orderNumber = Date.now();
  const now = new Date().toISOString();
  const paymentMethod = body.paymentMethod === "GCash" ? "gcash" : "pay_merchant_directly";
  const statements = [];
  if (!existingCustomer) {
    statements.push(env.DB.prepare(`
      INSERT INTO customers (id, tenant_id, user_id, full_name, phone, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(customerId, store.id, user.id, customer.fullName.trim(), customer.phone, now));
  } else {
    statements.push(env.DB.prepare("UPDATE customers SET full_name = ?, phone = ? WHERE id = ? AND tenant_id = ?")
      .bind(customer.fullName.trim(), customer.phone, customerId, store.id));
  }
  statements.push(env.DB.prepare(`
    INSERT INTO orders (
      id, tenant_id, order_number, customer_id, customer_name, customer_phone,
      fulfillment_mode, delivery_address_text, delivery_landmark, delivery_instructions,
      delivery_latitude, delivery_longitude, payment_method, status,
      item_subtotal_minor, discount_minor, eligible_subtotal_minor, delivery_fee_minor,
      tip_minor, total_minor, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'merchant_delivery', ?, ?, ?, ?, ?, ?, 'new', ?, 0, ?, 0, 0, ?, ?, ?)
  `).bind(orderId, store.id, orderNumber, customerId, customer.fullName.trim(), customer.phone,
    customer.address.trim(), String(customer.landmark || "").trim() || null,
    String(customer.instructions || "").trim() || null, latitude, longitude, paymentMethod,
    subtotal, subtotal, subtotal, now, now));
  for (const item of itemRows) {
    statements.push(env.DB.prepare(`
      INSERT INTO order_items (id, tenant_id, order_id, product_id, product_name_snapshot, unit_price_minor, quantity, line_total_minor)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(item.id, store.id, orderId, item.productId, item.name, item.price, item.quantity, item.lineTotal));
  }
  statements.push(env.DB.prepare(`
    INSERT INTO order_idempotency_keys (id, user_id, request_key, order_id) VALUES (?, ?, ?, ?)
  `).bind(uuid(), user.id, requestKey, orderId));
  statements.push(env.DB.prepare(`
    INSERT INTO platform_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
    VALUES (?, ?, ?, 'order.created', 'order', ?, ?, ?)
  `).bind(uuid(), store.id, user.id, orderId, JSON.stringify({ orderNumber, itemCount: itemRows.length }), now));

  try {
    await env.DB.batch(statements);
  } catch (cause) {
    const prior = await env.DB.prepare("SELECT order_id FROM order_idempotency_keys WHERE user_id = ? AND request_key = ?")
      .bind(user.id, requestKey).first();
    if (!prior) throw cause;
    const priorOrder = await loadOrder(env, prior.order_id, store.id);
    return priorOrder ? json({ order: presentOrder(priorOrder) }) : error("Saved order could not be loaded.", 500);
  }
  const created = await loadOrder(env, orderId, store.id);
  return json({ order: presentOrder(created) }, 201);
}

async function customerOrders(env, user) {
  const { results } = await env.DB.prepare(`
    SELECT o.*, t.name AS restaurant_name FROM orders o
    JOIN customers c ON c.id = o.customer_id AND c.tenant_id = o.tenant_id
    JOIN tenants t ON t.id = o.tenant_id
    WHERE c.user_id = ? ORDER BY o.created_at DESC LIMIT 100
  `).bind(user.id).all();
  const orders = [];
  for (const row of results) {
    const full = await loadOrder(env, row.id, row.tenant_id);
    orders.push(presentOrder({ ...full, restaurant_name: row.restaurant_name }));
  }
  return json({ orders });
}

async function merchantOrders(env, user) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const { results } = await env.DB.prepare(`
    SELECT o.id FROM orders o WHERE o.tenant_id = ? ORDER BY o.created_at DESC LIMIT 100
  `).bind(user.tenant_id).all();
  const orders = [];
  for (const row of results) {
    const full = await loadOrder(env, row.id, user.tenant_id);
    orders.push(presentOrder(full));
  }
  return json({ orders });
}

async function updateMerchantOrder(request, env, user, orderId) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const body = await readJson(request);
  const next = body?.status;
  const allowed = { accepted: ["new"], rejected: ["new"], preparing: ["accepted"], ready_for_pickup: ["preparing"], completed: ["ready_for_pickup"] };
  if (!Object.hasOwn(allowed, next)) return error("That order status change is not allowed.", 400);
  const current = await loadOrder(env, orderId, user.tenant_id);
  if (!current) return error("Order not found.", 404);
  if (next === "completed" && current.status === "completed" && current.fee) {
    return json({ order: presentOrder(current) });
  }
  if (!allowed[next].includes(current.status)) return error("The order has already changed. Refresh and try again.", 409);
  if (next === "completed") {
    if (current.delivery_status !== "delivered") return error("The assigned rider must mark the order delivered first.", 409);
    const today = manilaDate();
    await processBillingCycles(env, today);
    const period = await env.DB.prepare(`
      SELECT period.id FROM subscriptions s
      JOIN billing_plans plan ON plan.id = s.plan_id AND plan.is_active = 1
      JOIN billing_periods period ON period.subscription_id = s.id
        AND period.tenant_id = s.tenant_id AND period.status = 'open'
      WHERE s.tenant_id = ? AND s.status = 'active'
        AND ? >= period.period_start AND ? < period.period_end
      ORDER BY s.created_at DESC LIMIT 1
    `).bind(user.tenant_id, today, today).first();
    if (!period) return error("There is no active billing period for this restaurant. Completion was not recorded.", 409);

    const completedAt = new Date().toISOString();
    try {
      const result = await env.DB.prepare(`
        UPDATE orders SET status = 'completed', merchant_completed_at = ?,
          completed_by_user_id = ?, updated_at = ?
        WHERE id = ? AND tenant_id = ? AND status = 'ready_for_pickup'
      `).bind(completedAt, user.id, completedAt, orderId, user.tenant_id).run();
      if (!result.meta.changes) return error("The order has already changed. Refresh and try again.", 409);
    } catch (cause) {
      const reason = String(cause?.message || "");
      if (reason.includes("active_billing_period_required")) return error("There is no active billing period for this restaurant. Completion was not recorded.", 409);
      if (reason.includes("delivered_rider_assignment_required")) return error("The assigned rider must mark the order delivered first.", 409);
      if (reason.includes("order_fee_already_recorded")) return error("A FoodHub fee is already recorded for this order.", 409);
      throw cause;
    }
    return json({ order: presentOrder(await loadOrder(env, orderId, user.tenant_id)) });
  }
  const changedAt = new Date().toISOString();
  const results = await env.DB.batch([
    env.DB.prepare(`
      UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND tenant_id = ? AND status = ?
    `).bind(next, changedAt, orderId, user.tenant_id, current.status),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json)
      SELECT ?, ?, ?, 'order.status_changed', 'order', ?, ?
      WHERE EXISTS (
        SELECT 1 FROM orders WHERE id = ? AND tenant_id = ? AND status = ? AND updated_at = ?
      )
    `).bind(uuid(), user.tenant_id, user.id, orderId, JSON.stringify({ from: current.status, to: next }),
      orderId, user.tenant_id, next, changedAt),
  ]);
  if (!results[0].meta.changes) return error("The order has already changed. Refresh and try again.", 409);
  const order = await loadOrder(env, orderId, user.tenant_id);
  return json({ order: presentOrder(order) });
}

async function merchantRiders(env, user) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const { results } = await env.DB.prepare(`
    SELECT rp.id, rp.rider_status, rp.vehicle_type, u.full_name, u.phone
    FROM rider_profiles rp JOIN users u ON u.id = rp.user_id
    WHERE rp.tenant_id = ? ORDER BY u.full_name
  `).bind(user.tenant_id).all();
  return json({ riders: results.map((rider) => ({
    id: rider.id,
    name: rider.full_name,
    phone: rider.phone,
    vehicle: rider.vehicle_type || "Not specified",
    status: rider.rider_status === "active" ? "Active" : "Inactive",
  })) });
}

async function loadDelivery(env, assignmentId) {
  const delivery = await env.DB.prepare(`
    SELECT da.id, da.tenant_id, da.order_id, da.rider_profile_id, da.status,
      o.order_number, o.customer_name, o.customer_phone, o.delivery_address_text,
      o.delivery_landmark, o.delivery_instructions, o.delivery_latitude, o.delivery_longitude,
      o.total_minor, t.name AS restaurant_name, ru.full_name AS rider_name, ru.phone AS rider_phone
    FROM delivery_assignments da
    JOIN orders o ON o.id = da.order_id AND o.tenant_id = da.tenant_id
    JOIN tenants t ON t.id = da.tenant_id
    JOIN rider_profiles rp ON rp.id = da.rider_profile_id AND rp.tenant_id = da.tenant_id
    JOIN users ru ON ru.id = rp.user_id
    WHERE da.id = ?
  `).bind(assignmentId).first();
  if (!delivery) return null;
  const { results: items } = await env.DB.prepare(`
    SELECT product_name_snapshot AS name, quantity, unit_price_minor AS price_minor
    FROM order_items WHERE order_id = ? AND tenant_id = ? ORDER BY id
  `).bind(delivery.order_id, delivery.tenant_id).all();
  const statusNames = { assigned: "Assigned", accepted: "Accepted", picked_up: "Picked Up", delivered: "Delivered", failed: "Failed", cancelled: "Cancelled" };
  return {
    id: delivery.id,
    orderId: delivery.order_id,
    tenantId: delivery.tenant_id,
    riderProfileId: delivery.rider_profile_id,
    rider: delivery.rider_name,
    riderPhone: delivery.rider_phone,
    order: `FH-${delivery.order_number}`,
    customer: delivery.customer_name,
    phone: delivery.customer_phone,
    address: delivery.delivery_address_text,
    landmark: delivery.delivery_landmark || "",
    instructions: delivery.delivery_instructions || "",
    latitude: delivery.delivery_latitude,
    longitude: delivery.delivery_longitude,
    amount: delivery.total_minor / 100,
    items: items.map((item) => ({ name: item.name, quantity: item.quantity, price: item.price_minor / 100 })),
    status: statusNames[delivery.status] || delivery.status,
    statusCode: delivery.status,
  };
}

async function merchantDeliveries(env, user) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const { results } = await env.DB.prepare(`
    SELECT o.id AS order_id, da.id AS assignment_id, da.status AS assignment_status
    FROM orders o
    LEFT JOIN delivery_assignments da ON da.id = (
      SELECT recent.id FROM delivery_assignments recent
      WHERE recent.order_id = o.id AND recent.tenant_id = o.tenant_id
      ORDER BY recent.created_at DESC, recent.id DESC LIMIT 1
    )
    WHERE o.tenant_id = ? AND o.status IN ('ready_for_pickup','out_for_delivery','completed')
    ORDER BY o.created_at DESC LIMIT 100
  `).bind(user.tenant_id).all();
  const deliveries = [];
  for (const row of results) {
    if (row.assignment_id && !["cancelled", "failed"].includes(row.assignment_status)) {
      deliveries.push(await loadDelivery(env, row.assignment_id));
    } else {
      const order = await loadOrder(env, row.order_id, user.tenant_id);
      deliveries.push({
        id: null,
        orderId: order.id,
        riderProfileId: null,
        rider: "Unassigned",
        order: `FH-${order.order_number}`,
        customer: order.customer_name,
        phone: order.customer_phone,
        address: order.delivery_address_text,
        landmark: order.delivery_landmark || "",
        instructions: order.delivery_instructions || "",
        latitude: order.delivery_latitude,
        longitude: order.delivery_longitude,
        amount: order.total_minor / 100,
        items: order.items.map((item) => ({ name: item.name, quantity: item.quantity, price: item.price_minor / 100 })),
        status: "Ready for Pickup",
        statusCode: "unassigned",
      });
    }
  }
  return json({ deliveries });
}

async function assignDelivery(request, env, user, orderId) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const body = await readJson(request);
  if (typeof body?.riderProfileId !== "string") return error("Choose an active rider.", 400);
  const order = await loadOrder(env, orderId, user.tenant_id);
  const rider = await env.DB.prepare(`
      SELECT rp.id FROM rider_profiles rp JOIN users u ON u.id = rp.user_id
      WHERE rp.id = ? AND rp.tenant_id = ? AND rp.rider_status = 'active' AND u.account_status = 'active'
    `).bind(body.riderProfileId, user.tenant_id).first();
  if (!order) return error("Order not found.", 404);
  if (order.status !== "ready_for_pickup") return error("Only ready orders can be assigned to a rider.", 409);
  if (order.delivery_status && !["cancelled", "failed"].includes(order.delivery_status)) return error("This order already has a delivery assignment.", 409);
  if (!rider) return error("That rider is not active for this restaurant.", 404);
  const assignmentId = uuid();
  const now = new Date().toISOString();
  try {
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO delivery_assignments (id, tenant_id, order_id, rider_profile_id, status, assigned_by_user_id, assigned_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'assigned', ?, ?, ?, ?)
      `).bind(assignmentId, user.tenant_id, orderId, rider.id, user.id, now, now, now),
      env.DB.prepare(`
        INSERT INTO delivery_status_history (id, tenant_id, delivery_assignment_id, status, actor_user_id, created_at)
        VALUES (?, ?, ?, 'assigned', ?, ?)
      `).bind(uuid(), user.tenant_id, assignmentId, user.id, now),
      env.DB.prepare(`
        INSERT INTO platform_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
        VALUES (?, ?, ?, 'delivery.assigned', 'delivery_assignment', ?, ?, ?)
      `).bind(uuid(), user.tenant_id, user.id, assignmentId, JSON.stringify({ orderId, riderProfileId: rider.id }), now),
    ]);
  } catch (cause) {
    const active = await env.DB.prepare(`
      SELECT id FROM delivery_assignments WHERE order_id = ? AND status IN ('assigned','accepted','picked_up')
    `).bind(orderId).first();
    if (active) return error("This order already has an active rider assignment.", 409);
    throw cause;
  }
  return json({ delivery: await loadDelivery(env, assignmentId) }, 201);
}

async function riderDeliveries(env, user) {
  if (user.role !== "rider") return error("Rider access required.", 403);
  const profile = await env.DB.prepare(`
    SELECT id FROM rider_profiles WHERE user_id = ? AND rider_status = 'active'
  `).bind(user.id).first();
  if (!profile) return error("Active rider profile not found.", 403);
  const { results } = await env.DB.prepare(`
    SELECT id FROM delivery_assignments WHERE rider_profile_id = ?
    ORDER BY assigned_at DESC LIMIT 100
  `).bind(profile.id).all();
  const deliveries = [];
  for (const row of results) deliveries.push(await loadDelivery(env, row.id));
  return json({ deliveries: deliveries.filter(Boolean) });
}

async function updateRiderDelivery(request, env, user, assignmentId) {
  if (user.role !== "rider") return error("Rider access required.", 403);
  const profile = await env.DB.prepare(`
    SELECT id, tenant_id FROM rider_profiles WHERE user_id = ? AND rider_status = 'active'
  `).bind(user.id).first();
  if (!profile) return error("Active rider profile not found.", 403);
  const body = await readJson(request);
  const next = body?.status;
  const allowed = { accepted: ["assigned"], cancelled: ["assigned"], picked_up: ["accepted"], delivered: ["picked_up"] };
  if (!Object.hasOwn(allowed, next)) return error("That delivery status change is not allowed.", 400);
  const current = await env.DB.prepare(`
    SELECT id, order_id, status FROM delivery_assignments
    WHERE id = ? AND tenant_id = ? AND rider_profile_id = ?
  `).bind(assignmentId, profile.tenant_id, profile.id).first();
  if (!current) return error("Delivery assignment not found.", 404);
  if (!allowed[next].includes(current.status)) return error("This assignment has already changed. Refresh and try again.", 409);
  const now = new Date().toISOString();
  const results = await env.DB.batch([
    env.DB.prepare(`
      UPDATE delivery_assignments SET status = ?, updated_at = ?,
        accepted_at = CASE WHEN ? = 'accepted' THEN ? ELSE accepted_at END,
        picked_up_at = CASE WHEN ? = 'picked_up' THEN ? ELSE picked_up_at END,
        delivered_at = CASE WHEN ? = 'delivered' THEN ? ELSE delivered_at END
      WHERE id = ? AND tenant_id = ? AND rider_profile_id = ? AND status = ?
    `).bind(next, now, next, now, next, now, next, now, assignmentId, profile.tenant_id, profile.id, current.status),
    env.DB.prepare(`
      INSERT INTO delivery_status_history (id, tenant_id, delivery_assignment_id, status, actor_user_id, created_at)
      SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (
        SELECT 1 FROM delivery_assignments WHERE id = ? AND status = ? AND updated_at = ?
      )
    `).bind(uuid(), profile.tenant_id, assignmentId, next, user.id, now, assignmentId, next, now),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at)
      SELECT ?, ?, ?, 'delivery.status_changed', 'delivery_assignment', ?, ?, ?
      WHERE EXISTS (SELECT 1 FROM delivery_assignments WHERE id = ? AND status = ? AND updated_at = ?)
    `).bind(uuid(), profile.tenant_id, user.id, assignmentId, JSON.stringify({ from: current.status, to: next }), now, assignmentId, next, now),
  ]);
  if (!results[0].meta.changes) return error("This assignment has already changed. Refresh and try again.", 409);
  return json({ delivery: await loadDelivery(env, assignmentId) });
}

function passwordBytes(hex) {
  if (typeof hex !== "string" || !/^[a-f0-9]{64}$/i.test(hex)) return null;
  return Uint8Array.from(hex.match(/.{2}/g), (byte) => parseInt(byte, 16));
}

async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;
  const iterations = Number(parts[1]);
  const expected = passwordBytes(parts[3]);
  if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000 || !expected) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const actual = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(parts[2]), iterations }, key, 256));
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) difference |= actual[index] ^ expected[index];
  return difference === 0;
}

async function createPasswordHash(password) {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = toHex(saltBytes);
  const iterations = 210000;
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations }, key, 256));
  return `pbkdf2-sha256$${iterations}$${salt}$${toHex(bits)}`;
}

async function createRiderInvitation(request, env, user) {
  if (user.role !== "merchant" || !user.tenant_id) return error("Merchant access required.", 403);
  const body = await readJson(request);
  const name = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const vehicle = typeof body?.vehicleType === "string" ? body.vehicleType.trim() : "";
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return error("Enter a valid rider name and email.", 400);
  if (phone && !/^\+?[0-9 ()-]{7,24}$/.test(phone)) return error("Enter a valid rider phone number.", 400);
  if (vehicle.length > 60) return error("Vehicle type is too long.", 400);
  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ? COLLATE NOCASE").bind(email).first();
  if (existing) return error("An account already exists for that email.", 409);

  const userId = uuid();
  const profileId = uuid();
  const invitationId = uuid();
  const token = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll("-", "")}`;
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  const result = await env.DB.batch([
    env.DB.prepare(`INSERT INTO users (id,email,password_hash,full_name,phone,account_status) VALUES (?,?, 'invited$disabled', ?, ?, 'inactive')`)
      .bind(userId, email, name, phone || null),
    env.DB.prepare("INSERT INTO rider_profiles (id,tenant_id,user_id,rider_status,vehicle_type) VALUES (?,?,?,'inactive',?)")
      .bind(profileId, user.tenant_id, userId, vehicle || null),
    env.DB.prepare("INSERT INTO rider_invitations (id,tenant_id,user_id,token_hash,expires_at,created_by,created_at) VALUES (?,?,?,?,?,?,?)")
      .bind(invitationId, user.tenant_id, userId, await digest(token), expiresAt, user.id, now),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      VALUES (?,?,?,'rider.invited','rider_profile',?,?,?)
    `).bind(uuid(), user.tenant_id, user.id, profileId, JSON.stringify({ email, expiresAt }), now),
  ]);
  if (!result[0].meta.changes) return error("The rider invitation could not be created.", 409);
  const origin = request.headers.get("origin") || new URL(request.url).origin;
  return json({ invitation: { id: invitationId, email, expiresAt, inviteUrl: `${origin}/#riderInvite=${encodeURIComponent(token)}` } }, 201);
}

async function acceptRiderInvitation(request, env) {
  const body = await readJson(request);
  const token = typeof body?.token === "string" ? body.token : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!token || token.length > 100 || password.length < 12 || password.length > 1024) return error("Use the invitation link and choose a password with at least 12 characters.", 400);
  const tokenHash = await digest(token);
  const invitation = await env.DB.prepare(`
    SELECT invitation.id, invitation.user_id, invitation.tenant_id
    FROM rider_invitations invitation JOIN users u ON u.id = invitation.user_id
    WHERE invitation.token_hash = ? AND invitation.accepted_at IS NULL
      AND invitation.expires_at > ? AND u.account_status = 'inactive'
  `).bind(tokenHash, new Date().toISOString()).first();
  if (!invitation) return error("This rider invitation has expired or was already used.", 410);
  const passwordHash = await createPasswordHash(password);
  const now = new Date().toISOString();
  const result = await env.DB.batch([
    env.DB.prepare(`
      UPDATE users SET password_hash = ?, account_status = 'active', updated_at = ?
      WHERE id = ? AND account_status = 'inactive'
        AND EXISTS (SELECT 1 FROM rider_invitations i WHERE i.id = ? AND i.token_hash = ? AND i.accepted_at IS NULL AND i.expires_at > ?)
    `).bind(passwordHash, now, invitation.user_id, invitation.id, tokenHash, now),
    env.DB.prepare("UPDATE rider_profiles SET rider_status = 'active', updated_at = ? WHERE user_id = ? AND tenant_id = ?")
      .bind(now, invitation.user_id, invitation.tenant_id),
    env.DB.prepare("UPDATE rider_invitations SET accepted_at = ? WHERE id = ? AND accepted_at IS NULL")
      .bind(now, invitation.id),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      VALUES (?,?,?,'rider.invitation_accepted','rider_profile',?,?,?)
    `).bind(uuid(), invitation.tenant_id, invitation.user_id, invitation.user_id,
      JSON.stringify({ invitationId: invitation.id }), now),
  ]);
  if (!result[0].meta.changes) return error("This rider invitation has expired or was already used.", 410);

  const sessionToken = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll("-", "")}`;
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  await env.DB.prepare("INSERT INTO user_sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,?)")
    .bind(uuid(), invitation.user_id, await digest(sessionToken), expiresAt).run();
  const session = await authenticate(new Request(request.url, { headers: { cookie: `${COOKIE_NAME}=${sessionToken}` } }), env);
  return json({ user: session }, 200, {
    "set-cookie": `${COOKIE_NAME}=${encodeURIComponent(sessionToken)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`,
  });
}

async function createMerchantInvitation(request, env, admin) {
  if (admin.role !== "admin") return error("Platform administrator access required.", 403);
  const body = await readJson(request);
  const name = typeof body?.restaurantName === "string" ? body.restaurantName.trim() : "";
  const slug = typeof body?.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const ownerName = typeof body?.ownerName === "string" ? body.ownerName.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const address = typeof body?.address === "string" ? body.address.trim() : "";
  if (!name || name.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return error("Enter a restaurant name and valid URL slug.", 400);
  if (!ownerName || ownerName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return error("Enter a valid owner name and email.", 400);
  if (phone && !/^\+?[0-9 ()-]{7,24}$/.test(phone)) return error("Enter a valid owner phone number.", 400);
  if (address.length > 500) return error("Restaurant address is too long.", 400);
  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ? COLLATE NOCASE").bind(email).first();
  if (existing) return error("An account already exists for that email.", 409);
  const tenantId = uuid();
  const userId = uuid();
  const inviteId = uuid();
  const token = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll("-", "")}`;
  const tokenHash = await digest(token);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO tenants (id,name,slug,status,created_at,updated_at) VALUES (?,?,?,'pending',?,?)")
        .bind(tenantId, name, slug, now, now),
      env.DB.prepare("INSERT INTO users (id,email,password_hash,full_name,phone,account_status) VALUES (?,?,'invited$disabled',?,?, 'inactive')")
        .bind(userId, email, ownerName, phone || null),
      env.DB.prepare("INSERT INTO tenant_memberships (tenant_id,user_id,role,membership_status) VALUES (?,?,'owner','inactive')")
        .bind(tenantId, userId),
      env.DB.prepare("INSERT INTO store_settings (tenant_id,phone,address) VALUES (?,?,?)")
        .bind(tenantId, phone || null, address || null),
      env.DB.prepare("INSERT INTO merchant_invitations (id,tenant_id,user_id,token_hash,expires_at,created_by,created_at) VALUES (?,?,?,?,?,?,?)")
        .bind(inviteId, tenantId, userId, tokenHash, expiresAt, admin.id, now),
      env.DB.prepare(`
        INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
        VALUES (?,?,?,'merchant.invited','tenant',?,?,?)
      `).bind(uuid(), tenantId, admin.id, tenantId, JSON.stringify({ ownerEmail: email, slug }), now),
    ]);
  } catch (cause) {
    if (String(cause?.message || "").includes("tenants.slug")) return error("That restaurant slug is already in use.", 409);
    throw cause;
  }
  const origin = request.headers.get("origin") || new URL(request.url).origin;
  return json({ invitation: {
    tenantId, name, email, expiresAt,
    inviteUrl: `${origin}/#merchantInvite=${encodeURIComponent(token)}`,
  } }, 201);
}

async function acceptMerchantInvitation(request, env) {
  const body = await readJson(request);
  const token = typeof body?.token === "string" ? body.token : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!token || token.length > 100 || password.length < 12 || password.length > 1024) return error("Use the invitation link and choose a password with at least 12 characters.", 400);
  const tokenHash = await digest(token);
  const invite = await env.DB.prepare(`
    SELECT i.id,i.tenant_id,i.user_id FROM merchant_invitations i
    JOIN users u ON u.id = i.user_id
    WHERE i.token_hash = ? AND i.accepted_at IS NULL AND i.expires_at > ? AND u.account_status = 'inactive'
  `).bind(tokenHash, new Date().toISOString()).first();
  if (!invite) return error("This merchant invitation has expired or was already used.", 410);
  const passwordHash = await createPasswordHash(password);
  const now = new Date().toISOString();
  const result = await env.DB.batch([
    env.DB.prepare(`UPDATE users SET password_hash = ?, account_status = 'active', updated_at = ? WHERE id = ? AND account_status = 'inactive'`)
      .bind(passwordHash, now, invite.user_id),
    env.DB.prepare("UPDATE tenant_memberships SET membership_status = 'active' WHERE tenant_id = ? AND user_id = ? AND role = 'owner'")
      .bind(invite.tenant_id, invite.user_id),
    env.DB.prepare("UPDATE merchant_invitations SET accepted_at = ? WHERE id = ? AND accepted_at IS NULL")
      .bind(now, invite.id),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      VALUES (?,?,?,'merchant.invitation_accepted','tenant',?,?,?)
    `).bind(uuid(), invite.tenant_id, invite.user_id, invite.tenant_id, JSON.stringify({ invitationId: invite.id }), now),
  ]);
  if (!result[0].meta.changes) return error("This merchant invitation has expired or was already used.", 410);
  const sessionToken = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll("-", "")}`;
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  await env.DB.prepare("INSERT INTO user_sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,?)")
    .bind(uuid(), invite.user_id, await digest(sessionToken), expiresAt).run();
  const session = await authenticate(new Request(request.url, { headers: { cookie: `${COOKIE_NAME}=${sessionToken}` } }), env);
  return json({ user: session }, 200, {
    "set-cookie": `${COOKIE_NAME}=${encodeURIComponent(sessionToken)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`,
  });
}

async function createMerchantPasswordReset(request, env, admin, userId) {
  if (admin.role !== "admin") return error("Platform administrator access required.", 403);
  const account = await env.DB.prepare(`
    SELECT u.id,u.account_status,tm.tenant_id
    FROM users u JOIN tenant_memberships tm ON tm.user_id = u.id
    WHERE u.id = ? AND tm.membership_status = 'active'
    LIMIT 1
  `).bind(userId).first();
  if (!account || account.account_status !== "active") return error("Only active merchant accounts can receive a password reset link.", 409);

  const token = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll("-", "")}`;
  const tokenHash = await digest(token);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  const resetId = uuid();
  await env.DB.batch([
    env.DB.prepare("UPDATE password_reset_invitations SET expires_at = ? WHERE user_id = ? AND accepted_at IS NULL")
      .bind(now, userId),
    env.DB.prepare("INSERT INTO password_reset_invitations (id,user_id,token_hash,expires_at,created_by,created_at) VALUES (?,?,?,?,?,?)")
      .bind(resetId, userId, tokenHash, expiresAt, admin.id, now),
    env.DB.prepare("INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at) VALUES (?,?,?,'merchant.password_reset_link_issued','user',?,?,?)")
      .bind(uuid(), account.tenant_id, admin.id, userId, JSON.stringify({ resetId, expiresAt }), now),
  ]);
  const origin = String(env.APP_ORIGIN || request.headers.get("origin") || new URL(request.url).origin).split(",")[0].trim();
  return json({ reset: { expiresAt, resetUrl: `${origin}/#passwordReset=${encodeURIComponent(token)}` } }, 201);
}

async function acceptPasswordReset(request, env) {
  const body = await readJson(request);
  const token = typeof body?.token === "string" ? body.token : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!token || token.length > 100 || password.length < 12 || password.length > 1024) return error("Use the reset link and choose a password with at least 12 characters.", 400);
  const now = new Date().toISOString();
  const tokenHash = await digest(token);
  const reset = await env.DB.prepare(`
    SELECT r.id,r.user_id,tm.tenant_id
    FROM password_reset_invitations r JOIN users u ON u.id = r.user_id
    JOIN tenant_memberships tm ON tm.user_id = u.id AND tm.membership_status = 'active'
    WHERE r.token_hash = ? AND r.accepted_at IS NULL AND r.expires_at > ? AND u.account_status = 'active'
    LIMIT 1
  `).bind(tokenHash, now).first();
  if (!reset) return error("This password reset link has expired or was already used.", 410);
  const passwordHash = await createPasswordHash(password);
  const result = await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ? AND account_status = 'active'")
      .bind(passwordHash, now, reset.user_id),
    env.DB.prepare("UPDATE password_reset_invitations SET accepted_at = ? WHERE id = ? AND token_hash = ? AND accepted_at IS NULL AND expires_at > ?")
      .bind(now, reset.id, tokenHash, now),
    env.DB.prepare("DELETE FROM user_sessions WHERE user_id = ?").bind(reset.user_id),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      VALUES (?,?,?,'merchant.password_reset_completed','user',?,?,?)
    `).bind(uuid(), reset.tenant_id, reset.user_id, reset.user_id, JSON.stringify({ resetId: reset.id }), now),
  ]);
  if (!result[0].meta.changes) return error("This password reset link has expired or was already used.", 410);
  return json({ ok: true });
}

async function adminTenants(env, user) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  const { results } = await env.DB.prepare(`
    SELECT t.id,t.name,t.slug,t.status,t.created_at,owner.full_name AS owner_name,
      owner.email AS owner_email,s.phone,s.address,
      plan.name AS plan_name,sub.status AS subscription_status
    FROM tenants t
    LEFT JOIN tenant_memberships tm ON tm.tenant_id = t.id AND tm.role = 'owner'
    LEFT JOIN users owner ON owner.id = tm.user_id
    LEFT JOIN subscriptions sub ON sub.id = (SELECT recent.id FROM subscriptions recent WHERE recent.tenant_id = t.id ORDER BY recent.created_at DESC LIMIT 1)
    LEFT JOIN billing_plans plan ON plan.id = sub.plan_id
    LEFT JOIN store_settings s ON s.tenant_id = t.id
    ORDER BY t.created_at DESC
  `).all();
  return json({ restaurants: results });
}

async function adminUsers(env, user) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  const { results } = await env.DB.prepare(`
    SELECT u.id,u.full_name,u.email,u.phone,u.created_at,
      CASE WHEN pa.user_id IS NOT NULL THEN 'admin'
           WHEN rp.user_id IS NOT NULL THEN 'rider'
           WHEN EXISTS (SELECT 1 FROM tenant_memberships member WHERE member.user_id = u.id) THEN 'merchant'
           ELSE 'customer' END AS role,
      COALESCE(t.name, CASE WHEN pa.user_id IS NOT NULL THEN 'FoodHub Platform' ELSE NULL END) AS organization,
      CASE WHEN u.account_status = 'active' THEN 'active'
           WHEN u.account_status = 'locked' THEN 'locked'
           WHEN EXISTS (SELECT 1 FROM merchant_invitations i WHERE i.user_id = u.id AND i.accepted_at IS NULL)
             OR EXISTS (SELECT 1 FROM rider_invitations i WHERE i.user_id = u.id AND i.accepted_at IS NULL)
             THEN 'pending'
           ELSE 'inactive' END AS status
    FROM users u
    LEFT JOIN platform_admins pa ON pa.user_id = u.id
    LEFT JOIN rider_profiles rp ON rp.user_id = u.id
    LEFT JOIN (
      SELECT user_id, MIN(tenant_id) AS tenant_id FROM tenant_memberships WHERE role = 'owner' GROUP BY user_id
    ) tm ON tm.user_id = u.id
    LEFT JOIN tenants t ON t.id = COALESCE(tm.tenant_id, rp.tenant_id)
    ORDER BY u.created_at DESC, u.email COLLATE NOCASE
  `).all();
  return json({ users: results });
}

async function updateAdminUserStatus(request, env, actor, userId) {
  if (actor.role !== "admin") return error("Platform administrator access required.", 403);
  const body = await readJson(request);
  const status = body?.status;
  if (!["active", "inactive"].includes(status)) return error("Choose active or inactive account status.", 400);
  const target = await env.DB.prepare(`
    SELECT u.id,u.account_status,pa.user_id AS admin_id,
      EXISTS (SELECT 1 FROM tenant_memberships tm WHERE tm.user_id = u.id) AS is_merchant,
      EXISTS (SELECT 1 FROM rider_profiles rp WHERE rp.user_id = u.id) AS is_rider,
      EXISTS (SELECT 1 FROM merchant_invitations i WHERE i.user_id = u.id AND i.accepted_at IS NULL) OR
      EXISTS (SELECT 1 FROM rider_invitations i WHERE i.user_id = u.id AND i.accepted_at IS NULL) AS has_pending_invitation,
      EXISTS (
        SELECT 1 FROM delivery_assignments da JOIN rider_profiles rp ON rp.id = da.rider_profile_id
        WHERE rp.user_id = u.id AND da.status IN ('assigned','accepted','picked_up')
      ) AS has_active_delivery
    FROM users u LEFT JOIN platform_admins pa ON pa.user_id = u.id WHERE u.id = ?
  `).bind(userId).first();
  if (!target) return error("User not found.", 404);
  if (target.admin_id || (!target.is_merchant && !target.is_rider)) return error("Only merchant and rider accounts can be managed here.", 403);
  if (target.has_pending_invitation) return error("Accept or replace the pending invitation before changing account status.", 409);
  if (status === "inactive" && target.is_rider && target.has_active_delivery) return error("Reassign or complete the rider's active deliveries before deactivating this account.", 409);
  if (target.account_status === status) return json({ ok: true, status });

  const now = new Date().toISOString();
  const statements = [env.DB.prepare("UPDATE users SET account_status = ?, updated_at = ? WHERE id = ? AND account_status = ?")
    .bind(status, now, userId, target.account_status)];
  if (target.is_merchant) statements.push(env.DB.prepare("UPDATE tenant_memberships SET membership_status = ? WHERE user_id = ?").bind(status, userId));
  if (target.is_rider) statements.push(env.DB.prepare("UPDATE rider_profiles SET rider_status = ?, updated_at = ? WHERE user_id = ?").bind(status, now, userId));
  if (status === "inactive") statements.push(env.DB.prepare("DELETE FROM user_sessions WHERE user_id = ?").bind(userId));
  statements.push(env.DB.prepare(`
    INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
    VALUES (?,COALESCE((SELECT tenant_id FROM tenant_memberships WHERE user_id = ? LIMIT 1),
      (SELECT tenant_id FROM rider_profiles WHERE user_id = ? LIMIT 1)),?,?,'user',?,?,?)
  `).bind(uuid(), userId, userId, actor.id, `user.${status}`, userId,
    JSON.stringify({ previousStatus: target.account_status, status }), now));
  const results = await env.DB.batch(statements);
  if (!results[0].meta.changes) return error("The user status changed before this update completed. Refresh and try again.", 409);
  return json({ ok: true, status });
}

async function renewAdminUserInvitation(request, env, actor, userId) {
  if (actor.role !== "admin") return error("Platform administrator access required.", 403);
  const invitation = await env.DB.prepare(`
    SELECT i.id,i.tenant_id,i.user_id,'merchant' AS role
    FROM merchant_invitations i WHERE i.user_id = ? AND i.accepted_at IS NULL
    UNION ALL
    SELECT i.id,i.tenant_id,i.user_id,'rider' AS role
    FROM rider_invitations i WHERE i.user_id = ? AND i.accepted_at IS NULL
    LIMIT 1
  `).bind(userId, userId).first();
  if (!invitation) return error("No pending merchant or rider invitation exists for this account.", 404);

  const token = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll("-", "")}`;
  const tokenHash = await digest(token);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  const table = invitation.role === "merchant" ? "merchant_invitations" : "rider_invitations";
  const result = await env.DB.batch([
    env.DB.prepare(`UPDATE ${table} SET token_hash = ?, expires_at = ?, created_by = ?, created_at = ? WHERE id = ? AND accepted_at IS NULL`)
      .bind(tokenHash, expiresAt, actor.id, now, invitation.id),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      SELECT ?, ?, ?, ?, 'user', ?, ?, ? WHERE EXISTS (
        SELECT 1 FROM ${table} WHERE id = ? AND token_hash = ? AND accepted_at IS NULL
      )
    `).bind(uuid(), invitation.tenant_id, actor.id, `${invitation.role}.invitation_renewed`,
      userId, JSON.stringify({ invitationId: invitation.id, expiresAt }), now, invitation.id, tokenHash),
  ]);
  if (!result[0].meta.changes) return error("The invitation changed before it could be renewed. Refresh and try again.", 409);
  const configuredOrigin = String(env.APP_ORIGIN || request.headers.get("origin") || new URL(request.url).origin).split(",")[0].trim();
  const baseUrl = invitation.role === "merchant" ? "merchantInvite" : "riderInvite";
  return json({ invitation: {
    expiresAt,
    inviteUrl: `${configuredOrigin}/#${baseUrl}=${encodeURIComponent(token)}`,
  } });
}

async function updateTenantStatus(request, env, user, tenantId) {
  if (user.role !== "admin") return error("Platform administrator access required.", 403);
  const body = await readJson(request);
  const status = body?.status;
  if (!["active", "suspended", "closed"].includes(status)) return error("Choose an allowed restaurant status.", 400);
  const now = new Date().toISOString();
  const result = await env.DB.batch([
    env.DB.prepare("UPDATE tenants SET status = ?, updated_at = ? WHERE id = ? AND status <> 'closed'")
      .bind(status, now, tenantId),
    env.DB.prepare(`
      INSERT INTO platform_audit_logs (id,tenant_id,actor_user_id,action,entity_type,entity_id,details_json,created_at)
      SELECT ?,id,?,'tenant.status_changed','tenant',id,?,? FROM tenants WHERE id = ? AND updated_at = ?
    `).bind(uuid(), user.id, JSON.stringify({ status }), now, tenantId, now),
  ]);
  return result[0].meta.changes ? json({ ok: true, status }) : error("Restaurant not found or already closed.", 404);
}

async function loginRateLimit(env, request, email, now) {
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const keyHash = await digest(`${ip}|${email}`);
  const row = await env.DB.prepare("SELECT locked_until FROM login_rate_limits WHERE key_hash = ?").bind(keyHash).first();
  return { keyHash, locked: Boolean(row?.locked_until && row.locked_until > now) };
}

async function recordLoginFailure(env, keyHash, now) {
  const windowStart = new Date(Date.now() - 15 * 60000).toISOString();
  const lockUntil = new Date(Date.now() + 15 * 60000).toISOString();
  await env.DB.prepare(`
    INSERT INTO login_rate_limits (key_hash,window_started_at,attempts,locked_until,updated_at)
    VALUES (?, ?, 1, NULL, ?)
    ON CONFLICT(key_hash) DO UPDATE SET
      attempts = CASE WHEN login_rate_limits.window_started_at < ? THEN 1 ELSE login_rate_limits.attempts + 1 END,
      window_started_at = CASE WHEN login_rate_limits.window_started_at < ? THEN ? ELSE login_rate_limits.window_started_at END,
      locked_until = CASE WHEN (CASE WHEN login_rate_limits.window_started_at < ? THEN 1 ELSE login_rate_limits.attempts + 1 END) >= 5 THEN ? ELSE login_rate_limits.locked_until END,
      updated_at = excluded.updated_at
  `).bind(keyHash, now, now, windowStart, windowStart, now, windowStart, lockUntil).run();
}

async function routeApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (["POST", "PATCH", "PUT", "DELETE"].includes(request.method) && !sameOriginMutation(request, env)) {
    return error("The request origin is not allowed.", 403);
  }

  if (path === "/api/health" && request.method === "GET") return json({ status: "ok" });

  if (path === "/api/auth/login" && request.method === "POST") {
    const body = await readJson(request);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!email || !password || email.length > 254 || password.length > 1024) return error("Email and password are required.", 400);

    const now = new Date().toISOString();
    const rate = await loginRateLimit(env, request, email, now);
    if (rate.locked) return json({ error: "Too many sign-in attempts. Try again in 15 minutes." }, 429, { "retry-after": "900" });

    const user = await env.DB.prepare("SELECT id, email, full_name, password_hash, account_status FROM users WHERE email = ? COLLATE NOCASE").bind(email).first();
    const valid = user && user.account_status === "active" && await verifyPassword(password, user.password_hash);
    if (!valid) {
      await recordLoginFailure(env, rate.keyHash, now);
      return error("Email or password is incorrect.", 401);
    }
    await env.DB.prepare("DELETE FROM login_rate_limits WHERE key_hash = ?").bind(rate.keyHash).run();

    const sessionToken = `${crypto.randomUUID()}${crypto.randomUUID().replaceAll("-", "")}`;
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
    await env.DB.prepare("INSERT INTO user_sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)")
      .bind(uuid(), user.id, await digest(sessionToken), expiresAt).run();
    const sessionUser = await authenticate(new Request(request.url, { headers: { cookie: `${COOKIE_NAME}=${sessionToken}` } }), env);
    return json({ user: sessionUser }, 200, {
      "set-cookie": `${COOKIE_NAME}=${encodeURIComponent(sessionToken)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`,
    });
  }

  if (path === "/api/auth/logout" && request.method === "POST") {
    const token = cookieValue(request, COOKIE_NAME);
    if (token) await env.DB.prepare("DELETE FROM user_sessions WHERE token_hash = ?").bind(await digest(token)).run();
    return json({ ok: true }, 200, { "set-cookie": `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
  }

  if (path === "/api/auth/me" && request.method === "GET") {
    const user = await authenticate(request, env);
    return user ? json({ user }) : error("Sign in required.", 401);
  }

  if (path === "/api/auth/rider-invitations/accept" && request.method === "POST") {
    return acceptRiderInvitation(request, env);
  }
  if (path === "/api/auth/merchant-invitations/accept" && request.method === "POST") {
    return acceptMerchantInvitation(request, env);
  }
  if (path === "/api/auth/password-reset/accept" && request.method === "POST") {
    return acceptPasswordReset(request, env);
  }

  if (path === "/api/merchant/billing" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return merchantBilling(env, user);
  }

  if (path === "/api/merchant/settings" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return merchantStoreSettings(env, user);
  }

  if (path === "/api/merchant/settings" && request.method === "PATCH") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    const body = await readJson(request);
    if (!body || typeof body !== "object") return error("Store settings are required.", 400);
    return merchantStoreSettings(env, user, body);
  }

  if (path === "/api/merchant/menu" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return merchantMenu(env, user);
  }

  if (path === "/api/merchant/menu/images" && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return uploadMenuImage(request, env, user);
  }

  const merchantMenuImageRequest = path.match(/^\/api\/merchant\/menu\/images\/([0-9a-f-]+)$/i);
  if (merchantMenuImageRequest && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return merchantMenuImage(env, user, merchantMenuImageRequest[1]);
  }

  if (path === "/api/merchant/menu/products" && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return saveMerchantProduct(request, env, user);
  }

  const merchantProduct = path.match(/^\/api\/merchant\/menu\/products\/([0-9a-f-]+)$/i);
  if (merchantProduct && request.method === "PATCH") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return saveMerchantProduct(request, env, user, merchantProduct[1]);
  }
  if (merchantProduct && request.method === "DELETE") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return archiveMerchantProduct(env, user, merchantProduct[1]);
  }

  const merchantReceipt = path.match(/^\/api\/merchant\/billing\/payments\/([0-9a-f-]+)\/receipt$/i);
  if (merchantReceipt && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return paymentReceipt(env, user, merchantReceipt[1]);
  }

  const submitPayment = path.match(/^\/api\/merchant\/billing\/invoices\/([0-9a-f-]+)\/payments$/i);
  if (submitPayment && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return submitInvoicePayment(request, env, user, submitPayment[1]);
  }

  if (path === "/api/admin/billing/payments" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return adminPaymentSubmissions(env, user);
  }

  if (path === "/api/admin/billing/settings" && ["GET", "PATCH"].includes(request.method)) {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return adminBillingSettings(request, env, user, request.method === "PATCH");
  }

  if (path === "/api/admin/subscriptions" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return adminSubscriptions(env, user);
  }

  if (path === "/api/admin/billing/invoices" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return adminInvoices(env, user);
  }

  const invoiceAdjustment = path.match(/^\/api\/admin\/billing\/invoices\/([0-9a-f-]+)\/adjustments$/i);
  if (invoiceAdjustment && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return adjustInvoice(request, env, user, invoiceAdjustment[1]);
  }

  if (path === "/api/admin/restaurants" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return adminTenants(env, user);
  }

  if (path === "/api/admin/users" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return adminUsers(env, user);
  }

  const adminUser = path.match(/^\/api\/admin\/users\/([0-9a-f-]+)$/i);
  if (adminUser && request.method === "PATCH") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return updateAdminUserStatus(request, env, user, adminUser[1]);
  }

  const renewUserInvitation = path.match(/^\/api\/admin\/users\/([0-9a-f-]+)\/invitation$/i);
  if (renewUserInvitation && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return renewAdminUserInvitation(request, env, user, renewUserInvitation[1]);
  }

  const merchantPasswordReset = path.match(/^\/api\/admin\/users\/([0-9a-f-]+)\/password-reset$/i);
  if (merchantPasswordReset && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return createMerchantPasswordReset(request, env, user, merchantPasswordReset[1]);
  }

  if (path === "/api/admin/restaurants" && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return createMerchantInvitation(request, env, user);
  }

  const tenantStatus = path.match(/^\/api\/admin\/restaurants\/([0-9a-f-]+)$/i);
  if (tenantStatus && request.method === "PATCH") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return updateTenantStatus(request, env, user, tenantStatus[1]);
  }

  const activateSubscription = path.match(/^\/api\/admin\/subscriptions\/([0-9a-f-]+)\/activate$/i);
  if (activateSubscription && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return activateTenantSubscription(env, user, activateSubscription[1]);
  }

  const adminReceipt = path.match(/^\/api\/admin\/billing\/payments\/([0-9a-f-]+)\/receipt$/i);
  if (adminReceipt && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    if (user.role !== "admin") return error("Platform administrator access required.", 403);
    return paymentReceipt(env, user, adminReceipt[1]);
  }

  const verifyPayment = path.match(/^\/api\/admin\/billing\/payments\/([0-9a-f-]+)\/verify$/i);
  if (verifyPayment && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return verifyInvoicePayment(request, env, user, verifyPayment[1]);
  }

  if (path === "/api/admin/billing/run" && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    if (user.role !== "admin") return error("Platform administrator access required.", 403);
    return json(await processBillingCycles(env));
  }

  if (path === "/api/customer/orders" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    if (user.role !== "customer") return error("Customer access required.", 403);
    return customerOrders(env, user);
  }

  if (path === "/api/merchant/orders" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return merchantOrders(env, user);
  }

  if (path === "/api/merchant/riders" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return merchantRiders(env, user);
  }

  if (path === "/api/merchant/riders/invitations" && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return createRiderInvitation(request, env, user);
  }

  if (path === "/api/merchant/deliveries" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return merchantDeliveries(env, user);
  }

  const assignOrder = path.match(/^\/api\/merchant\/orders\/([0-9a-f-]+)\/assignments$/i);
  if (assignOrder && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return assignDelivery(request, env, user, assignOrder[1]);
  }

  const merchantOrder = path.match(/^\/api\/merchant\/orders\/([0-9a-f-]+)$/i);
  if (merchantOrder && request.method === "PATCH") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return updateMerchantOrder(request, env, user, merchantOrder[1]);
  }

  if (path === "/api/rider/deliveries" && request.method === "GET") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return riderDeliveries(env, user);
  }

  const riderDelivery = path.match(/^\/api\/rider\/deliveries\/([0-9a-f-]+)$/i);
  if (riderDelivery && request.method === "PATCH") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return updateRiderDelivery(request, env, user, riderDelivery[1]);
  }

  const orderCreate = path.match(/^\/api\/stores\/([a-z0-9-]+)\/orders$/i);
  if (orderCreate && request.method === "POST") {
    const user = await authenticate(request, env);
    if (!user) return error("Sign in required.", 401);
    return createOrder(request, env, user, orderCreate[1]);
  }

  const publicMenu = path.match(/^\/api\/stores\/([a-z0-9-]+)\/menu$/i);
  if (publicMenu && request.method === "GET") {
    const store = await env.DB.prepare(`
      SELECT t.id, t.name, t.slug, t.status, s.description, s.logo_object_key, s.phone, s.address,
        s.accepts_pickup, s.accepts_merchant_delivery, s.ordering_enabled
      FROM tenants t JOIN store_settings s ON s.tenant_id = t.id
      WHERE t.slug = ? COLLATE NOCASE AND t.status = 'active'
    `).bind(publicMenu[1]).first();
    if (!store) return error("Store not found.", 404);
    const { results } = await env.DB.prepare(`
      SELECT c.id AS category_id, c.name AS category, c.sort_order AS category_order,
        p.id, p.name, p.description, p.price_minor, p.image_object_key, p.sort_order
      FROM categories c JOIN products p ON p.category_id = c.id AND p.tenant_id = c.tenant_id
      WHERE c.tenant_id = ? AND c.is_active = 1 AND p.is_available = 1 AND p.archived_at IS NULL
      ORDER BY c.sort_order, p.sort_order, p.name
    `).bind(store.id).all();
    return json({ store, products: results.map((product) => ({
      ...product,
      image_url: product.image_object_key ? `/api/stores/${store.slug}/menu-images/${product.id}` : null,
    })) });
  }

  const publicMenuImageRequest = path.match(/^\/api\/stores\/([a-z0-9-]+)\/menu-images\/([0-9a-f-]+)$/i);
  if (publicMenuImageRequest && request.method === "GET") {
    return publicMenuImage(env, publicMenuImageRequest[1], publicMenuImageRequest[2]);
  }

  return error("API route not found.", 404);
}

export default {
  async scheduled(_controller, env, ctx) {
    const ownsDatabase = Boolean(env.HYPERDRIVE?.connectionString);
    const db = ownsDatabase ? createPostgresDatabase(env.HYPERDRIVE.connectionString) : env.DB;
    ctx.waitUntil(processBillingCycles({ ...env, DB: db })
      .then((summary) => console.log("FoodHub billing cycle run completed", summary))
      .catch((cause) => console.error("FoodHub billing cycle failed", cause))
      .finally(() => ownsDatabase ? db.close() : undefined));
  },
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/api/health" && request.method === "GET") return json({ status: "ok" });
    if (pathname.startsWith("/api/")) {
      let db;
      let ownsDatabase = false;
      try {
        ownsDatabase = Boolean(env.HYPERDRIVE?.connectionString);
        db = ownsDatabase ? createPostgresDatabase(env.HYPERDRIVE.connectionString) : env.DB;
        return await routeApi(request, { ...env, DB: db });
      }
      catch (cause) {
        console.error("FoodHub API error", cause);
        return error("The request could not be completed.", 500);
      } finally {
        if (ownsDatabase && db) await db.close();
      }
    }
    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    headers.set("x-content-type-options", "nosniff");
    headers.set("x-frame-options", "DENY");
    headers.set("referrer-policy", "same-origin");
    if (new URL(request.url).protocol === "https:") headers.set("strict-transport-security", "max-age=31536000; includeSubDomains");
    return new Response(assetResponse.body, { status: assetResponse.status, statusText: assetResponse.statusText, headers });
  },
};
