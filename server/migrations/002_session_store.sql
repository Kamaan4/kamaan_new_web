-- connect-pg-simple session store (required for admin login cookies).
-- Replaces any incompatible "session" table shape from older setups.
DROP TABLE IF EXISTS "session";
-- @end
CREATE TABLE "session" (
  "sid" varchar NOT NULL,
  "sess" json NOT NULL,
  "expire" timestamp(6) NOT NULL,
  CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
);
-- @end
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
-- @end
