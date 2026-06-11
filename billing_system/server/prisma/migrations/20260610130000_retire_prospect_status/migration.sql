-- Step 2 of the system cleanup: retire the "Prospect" client status.
--
-- Leads now live in CRM only (until they sign), so a Client record always means a
-- real customer. Any client currently marked PROSPECT becomes ACTIVE.
--
-- NOTE: the PROSPECT value is intentionally left in the ClientStatus enum so that
-- historical activity-log rows (fromStatus/toStatus = 'PROSPECT') stay valid. It is
-- simply no longer offered in the app, so no new prospect-clients can be created.

UPDATE "Client" SET "status" = 'ACTIVE' WHERE "status" = 'PROSPECT';
