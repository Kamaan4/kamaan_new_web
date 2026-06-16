-- Order-level discount and shipping on invoices (stored in cents).
-- Existing invoices default to 0 so totals are unchanged.
ALTER TABLE "Invoice" ADD COLUMN "discountCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN "shippingCents" INTEGER NOT NULL DEFAULT 0;
