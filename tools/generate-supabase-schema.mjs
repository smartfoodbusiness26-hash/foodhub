import { readFile, writeFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const migrationDirectory = fileURLToPath(new URL("../worker/migrations/", import.meta.url));
const outputPath = new URL("../supabase/migrations/202612050001_foodhub_schema.sql", import.meta.url);
const files = (await readdir(migrationDirectory)).filter((name) => name.endsWith(".sql") && name !== "0005_complete_order_with_fee.sql").sort();

function convertIgnoreInserts(sql) {
  const marker = /INSERT\s+OR\s+IGNORE\s+INTO/ig;
  let result = "";
  let cursor = 0;
  let match;
  while ((match = marker.exec(sql))) {
    result += sql.slice(cursor, match.index) + "INSERT INTO";
    let quote = null;
    let end = marker.lastIndex;
    for (; end < sql.length; end += 1) {
      const char = sql[end];
      const next = sql[end + 1];
      if (quote) {
        if (char === quote && next === quote) { end += 1; continue; }
        if (char === quote) quote = null;
      } else if (char === "'" || char === '"') quote = char;
      else if (char === ";") break;
    }
    result += sql.slice(marker.lastIndex, end).trimEnd() + " ON CONFLICT DO NOTHING;";
    cursor = Math.min(end + 1, sql.length);
    marker.lastIndex = cursor;
  }
  return result + sql.slice(cursor);
}

let schema = "";
for (const file of files) {
  schema += `-- Converted from ${file}\n`;
  schema += await readFile(join(migrationDirectory, file), "utf8");
  schema += "\n\n";
}

schema = schema
  .replace("email TEXT NOT NULL COLLATE NOCASE UNIQUE", "email TEXT NOT NULL")
  .replace("slug TEXT NOT NULL COLLATE NOCASE UNIQUE", "slug TEXT NOT NULL")
  .replace(/\bREAL\b/g, "DOUBLE PRECISION")
  .replace(/DEFAULT CURRENT_TIMESTAMP\b/g, "DEFAULT (to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"'))");
schema = convertIgnoreInserts(schema);
schema = schema.replace("CREATE TABLE IF NOT EXISTS platform_admins (", "CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_case_insensitive ON users(lower(email));\n\nCREATE TABLE IF NOT EXISTS platform_admins (");
schema = schema.replace("CREATE TABLE IF NOT EXISTS tenant_memberships (", "CREATE UNIQUE INDEX IF NOT EXISTS idx_tenants_slug_case_insensitive ON tenants(lower(slug));\n\nCREATE TABLE IF NOT EXISTS tenant_memberships (");

schema += `
-- Preserve D1's order-completion guard and billing side effects in PostgreSQL.
CREATE OR REPLACE FUNCTION foodhub_complete_order_with_fee() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  billing_period_id text;
  applied_fee_rate integer;
  fee_id text;
BEGIN
  IF OLD.status = 'completed' OR NEW.status <> 'completed' THEN
    RETURN NEW;
  END IF;

  IF NEW.merchant_completed_at IS NULL OR NEW.completed_by_user_id IS NULL THEN
    RAISE EXCEPTION 'completion_actor_required';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM tenant_memberships tm
    WHERE tm.tenant_id = NEW.tenant_id AND tm.user_id = NEW.completed_by_user_id
      AND tm.membership_status = 'active'
  ) THEN RAISE EXCEPTION 'active_merchant_membership_required'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM delivery_assignments da
    WHERE da.tenant_id = NEW.tenant_id AND da.order_id = NEW.id AND da.status = 'delivered'
  ) THEN RAISE EXCEPTION 'delivered_rider_assignment_required'; END IF;
  IF EXISTS (SELECT 1 FROM transaction_fees tf WHERE tf.order_id = NEW.id) THEN
    RAISE EXCEPTION 'order_fee_already_recorded';
  END IF;

  SELECT period.id, plan.transaction_fee_bps
  INTO billing_period_id, applied_fee_rate
  FROM subscriptions s
  JOIN billing_plans plan ON plan.id = s.plan_id AND plan.is_active = 1
  JOIN billing_periods period ON period.subscription_id = s.id
    AND period.tenant_id = s.tenant_id AND period.status = 'open'
  WHERE s.tenant_id = NEW.tenant_id AND s.status = 'active'
    AND ((NEW.merchant_completed_at::timestamptz AT TIME ZONE 'Asia/Manila')::date) >= period.period_start::date
    AND ((NEW.merchant_completed_at::timestamptz AT TIME ZONE 'Asia/Manila')::date) < period.period_end::date
  ORDER BY s.created_at DESC LIMIT 1;
  IF billing_period_id IS NULL THEN RAISE EXCEPTION 'active_billing_period_required'; END IF;

  fee_id := gen_random_uuid()::text;
  INSERT INTO transaction_fees (
    id, tenant_id, order_id, billing_period_id, eligible_amount_minor,
    fee_rate_bps, fee_amount_minor, status, completed_at
  ) VALUES (
    fee_id, NEW.tenant_id, NEW.id, billing_period_id, NEW.eligible_subtotal_minor,
    applied_fee_rate,
    FLOOR((NEW.eligible_subtotal_minor::numeric * applied_fee_rate + 5000) / 10000)::integer,
    'accrued', NEW.merchant_completed_at
  );
  INSERT INTO billing_audit_logs (
    id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at
  ) VALUES (
    gen_random_uuid()::text, NEW.tenant_id, NEW.completed_by_user_id,
    'transaction_fee.accrued', 'transaction_fee', fee_id,
    '{"source":"merchant_order_completion"}', NEW.merchant_completed_at
  );
  INSERT INTO platform_audit_logs (
    id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at
  ) VALUES (
    gen_random_uuid()::text, NEW.tenant_id, NEW.completed_by_user_id,
    'order.completed', 'order', NEW.id, '{"fee_recorded":true}', NEW.merchant_completed_at
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_complete_order_with_fee ON orders;
CREATE TRIGGER trg_complete_order_with_fee
AFTER UPDATE OF status ON orders
FOR EACH ROW EXECUTE FUNCTION foodhub_complete_order_with_fee();
`;

await (await import("node:fs/promises")).mkdir(fileURLToPath(new URL("../supabase/migrations/", import.meta.url)), { recursive: true });
await writeFile(outputPath, schema);
process.stdout.write(`Generated ${outputPath.pathname}\n`);
