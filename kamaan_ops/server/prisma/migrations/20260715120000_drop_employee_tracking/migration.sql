-- Drop employee desktop-agent tracking tables (Monitoring removed 2026-07-15).
-- Order: dependents first, then devices, then pairing codes.

DROP TABLE IF EXISTS "EmployeeActivity";
DROP TABLE IF EXISTS "AgentScreenshot";
DROP TABLE IF EXISTS "PairingCode";
DROP TABLE IF EXISTS "TrackedDevice";
