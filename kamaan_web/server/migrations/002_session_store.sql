-- connect-pg-simple session store (required for admin login cookies).
-- Idempotent: safe to run manually; does not DROP existing sessions.
-- @end
CREATE TABLE IF NOT EXISTS "session" (
  "sid" varchar NOT NULL,
  "sess" json NOT NULL,
  "expire" timestamp(6) NOT NULL,
  CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
);
-- @end
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
