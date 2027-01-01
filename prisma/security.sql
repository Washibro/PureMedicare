-- Pure Medicare Hair Clinic — PostgreSQL Security & Integrity Hardening
-- Run ONCE immediately after `npx prisma migrate dev --name init_pure_medicare`
-- (or paste at the bottom of your generated migration.sql inside the transaction).

-- 1. Money, inventory, and session integrity CHECK constraints
ALTER TABLE "Service"
  ADD CONSTRAINT "service_base_price_non_negative" CHECK ("basePrice" >= 0),
  ADD CONSTRAINT "service_duration_positive" CHECK ("durationMinutes" > 0);

ALTER TABLE "Patient"
  ADD CONSTRAINT "patient_age_range" CHECK ("age" IS NULL OR ("age" >= 0 AND "age" <= 130));

ALTER TABLE "TreatmentPackage"
  ADD CONSTRAINT "package_sessions_valid"
    CHECK ("totalSessions" > 0 AND "completedSessions" >= 0 AND "completedSessions" <= "totalSessions");

ALTER TABLE "SessionLog"
  ADD CONSTRAINT "session_number_positive" CHECK ("sessionNumber" > 0);

ALTER TABLE "Invoice"
  ADD CONSTRAINT "invoice_amounts_non_negative"
    CHECK ("subtotal" >= 0 AND "discount" >= 0 AND "totalAmount" >= 0 AND "paidAmount" >= 0 AND "dueAmount" >= 0),
  ADD CONSTRAINT "invoice_discount_lte_subtotal"
    CHECK ("discount" <= "subtotal"),
  ADD CONSTRAINT "invoice_total_matches"
    CHECK ("totalAmount" = "subtotal" - "discount"),
  ADD CONSTRAINT "invoice_paid_due_consistent"
    CHECK ("paidAmount" + "dueAmount" = "totalAmount" OR "status" IN ('VOID', 'REFUNDED'));

ALTER TABLE "Payment"
  ADD CONSTRAINT "payment_amount_positive" CHECK ("amount" > 0);

ALTER TABLE "Expense"
  ADD CONSTRAINT "expense_amount_positive" CHECK ("amount" > 0);

ALTER TABLE "InventoryItem"
  ADD CONSTRAINT "inventory_non_negative"
    CHECK ("quantity" >= 0 AND "lowStockThreshold" >= 0 AND "unitCost" >= 0);

-- 2. Consent safety guard: prevent publishing a Before/After case without signed consent
ALTER TABLE "BeforeAfterCase"
  ADD CONSTRAINT "before_after_publish_requires_consent"
    CHECK ("isPublished" = FALSE OR "consentSigned" = TRUE);

-- 3. Immutable AuditLog (append-only): block UPDATE and DELETE at the DB engine level
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'AuditLog is append-only; % operations are forbidden', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "audit_log_immutable" ON "AuditLog";
CREATE TRIGGER "audit_log_immutable"
  BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();

-- 4. Revoke accidental PUBLIC access on the application schema
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- 5. Least-privilege runtime DB user template (replace <STRONG_PASSWORD> before running as DB admin)
--    Use this restricted account for the running Next.js app (DATABASE_URL)
--    and keep the schema owner account only for Prisma migrations (DIRECT_URL / CI).
--
-- CREATE ROLE pure_medicare_app WITH LOGIN PASSWORD '<STRONG_PASSWORD>' NOINHERIT;
-- GRANT CONNECT ON DATABASE pure_medicare TO pure_medicare_app;
-- GRANT USAGE ON SCHEMA public TO pure_medicare_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pure_medicare_app;
-- REVOKE UPDATE, DELETE, TRUNCATE ON "AuditLog" FROM pure_medicare_app;
-- REVOKE DELETE, TRUNCATE ON "Invoice", "Payment", "Patient", "Prescription" FROM pure_medicare_app;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO pure_medicare_app;
-- ALTER DEFAULT PRIVILEGES IN SCHEMA public
--   GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO pure_medicare_app;
