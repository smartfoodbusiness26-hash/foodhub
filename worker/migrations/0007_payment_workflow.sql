ALTER TABLE payment_submissions ADD COLUMN payment_date TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_one_pending_per_invoice
  ON payment_submissions(invoice_id) WHERE status = 'pending';
