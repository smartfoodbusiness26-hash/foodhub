-- Completion is rejected unless a delivered rider assignment and an open
-- Asia/Manila billing period exist. The fee and audit records live in the
-- same SQLite statement/transaction as the order status update.
CREATE TRIGGER IF NOT EXISTS trg_complete_order_with_fee
AFTER UPDATE OF status ON orders
WHEN OLD.status <> 'completed' AND NEW.status = 'completed'
BEGIN
  SELECT CASE WHEN NEW.merchant_completed_at IS NULL OR NEW.completed_by_user_id IS NULL
    THEN RAISE(ABORT, 'completion_actor_required') END;

  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships tm
    WHERE tm.tenant_id = NEW.tenant_id
      AND tm.user_id = NEW.completed_by_user_id
      AND tm.membership_status = 'active'
  ) THEN RAISE(ABORT, 'active_merchant_membership_required') END;

  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM delivery_assignments da
    WHERE da.tenant_id = NEW.tenant_id
      AND da.order_id = NEW.id
      AND da.status = 'delivered'
  ) THEN RAISE(ABORT, 'delivered_rider_assignment_required') END;

  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM transaction_fees tf WHERE tf.order_id = NEW.id
  ) THEN RAISE(ABORT, 'order_fee_already_recorded') END;

  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM subscriptions s
    JOIN billing_plans bp ON bp.id = s.plan_id AND bp.is_active = 1
    JOIN billing_periods period ON period.subscription_id = s.id
      AND period.tenant_id = s.tenant_id AND period.status = 'open'
    WHERE s.tenant_id = NEW.tenant_id
      AND s.status = 'active'
      AND date(NEW.merchant_completed_at, '+8 hours') >= period.period_start
      AND date(NEW.merchant_completed_at, '+8 hours') < period.period_end
  ) THEN RAISE(ABORT, 'active_billing_period_required') END;

  INSERT INTO transaction_fees (
    id, tenant_id, order_id, billing_period_id, eligible_amount_minor,
    fee_rate_bps, fee_amount_minor, status, completed_at
  )
  SELECT lower(hex(randomblob(16))), NEW.tenant_id, NEW.id, period.id,
    NEW.eligible_subtotal_minor, plan.transaction_fee_bps,
    CAST((NEW.eligible_subtotal_minor * plan.transaction_fee_bps + 5000) / 10000 AS INTEGER),
    'accrued', NEW.merchant_completed_at
  FROM subscriptions s
  JOIN billing_plans plan ON plan.id = s.plan_id AND plan.is_active = 1
  JOIN billing_periods period ON period.subscription_id = s.id
    AND period.tenant_id = s.tenant_id AND period.status = 'open'
  WHERE s.tenant_id = NEW.tenant_id
    AND s.status = 'active'
    AND date(NEW.merchant_completed_at, '+8 hours') >= period.period_start
    AND date(NEW.merchant_completed_at, '+8 hours') < period.period_end
  ORDER BY s.created_at DESC
  LIMIT 1;

  INSERT INTO billing_audit_logs (
    id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at
  )
  SELECT lower(hex(randomblob(16))), NEW.tenant_id, NEW.completed_by_user_id,
    'transaction_fee.accrued', 'transaction_fee', tf.id,
    '{"source":"merchant_order_completion"}', NEW.merchant_completed_at
  FROM transaction_fees tf WHERE tf.order_id = NEW.id;

  INSERT INTO platform_audit_logs (
    id, tenant_id, actor_user_id, action, entity_type, entity_id, details_json, created_at
  ) VALUES (
    lower(hex(randomblob(16))), NEW.tenant_id, NEW.completed_by_user_id,
    'order.completed', 'order', NEW.id, '{"fee_recorded":true}', NEW.merchant_completed_at
  );
END;
