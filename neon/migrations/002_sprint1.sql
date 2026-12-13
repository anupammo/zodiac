-- Sprint 1: quiet hours, pause, weekly recap reminder, referrals, anonymous counters.
-- Additive only; safe to run twice.

ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS quiet_start text CHECK (quiet_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS quiet_end text CHECK (quiet_end ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS paused_until timestamptz;

ALTER TABLE push_reminders DROP CONSTRAINT IF EXISTS push_reminders_kind_check;
ALTER TABLE push_reminders ADD CONSTRAINT push_reminders_kind_check
  CHECK (kind IN ('morning','water','meal','water2','move','log','winddown','recap'));

-- One row per device that arrived through a friend's link. The device id is
-- hashed on the server; the first referrer wins.
CREATE TABLE IF NOT EXISTS referral_joins (
  device_hash text PRIMARY KEY CHECK (device_hash ~ '^[0-9a-f]{64}$'),
  code text NOT NULL CHECK (code ~ '^[A-Za-z0-9]{8}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS referral_joins_code ON referral_joins (code, created_at);

-- Privacy-first analytics: daily counters only. No user ids, no IP addresses.
CREATE TABLE IF NOT EXISTS daily_counts (
  day date NOT NULL,
  event text NOT NULL CHECK (length(event) <= 32),
  locale text NOT NULL CHECK (locale IN ('en','hi','bn')),
  bucket text NOT NULL DEFAULT '' CHECK (length(bucket) <= 32),
  n integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, locale, bucket)
);
