-- Account retention (docs/ACCOUNTS.md): accounts unused for 3 years are warned, then deleted
-- (privacy policy, "Accounts"). users.last_seen (006) is the activity clock; it is raised at most
-- once a day by any signed-in API request. Additive only; safe to run twice.
-- Deploy order: this migration first, then the code (the retention job needs the columns;
-- nothing else reads them).

-- When the "your account will be deleted" notice was recorded, and how it went out:
-- 'email' (sent through the configured provider) or 'none' (no provider; recorded only).
-- A notice older than the account's last_seen no longer counts (the person came back).
ALTER TABLE users ADD COLUMN IF NOT EXISTS retention_warned_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS retention_warn_channel text;
DO $$ BEGIN
  ALTER TABLE users ADD CONSTRAINT users_retention_warn_channel_check
    CHECK (retention_warn_channel IS NULL OR retention_warn_channel IN ('none', 'email'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- The job selects the oldest last_seen first.
CREATE INDEX IF NOT EXISTS users_last_seen ON users (last_seen);
