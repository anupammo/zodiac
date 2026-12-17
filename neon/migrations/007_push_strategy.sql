-- Push strategy v3 (docs/PUSH_STRATEGY.md): caps, fatigue tiers, jitter.
-- Per-device counters only, linked to nothing else. Additive only; safe to run twice.

-- When the app was last opened on this device. Existing devices start as "just opened"
-- so nobody is treated as dormant on the day this ships.
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS last_open_at timestamptz DEFAULT now();
-- Notifications in a row that were not tapped (reset by an open or a tap).
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS unopened smallint NOT NULL DEFAULT 0;
-- How many notifications went out on the device's local date `sent_day` (daily cap).
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS sent_day date;
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS sent_count smallint NOT NULL DEFAULT 0;
-- Last notification sent (90-minute gap, evening cap, dormant weekly limit).
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS last_push_at timestamptz;
-- When the one-off "your month ahead" win-back message was sent.
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS winback_at timestamptz;
-- Stable 0–240 s delivery offset per device.
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS jitter_s smallint;

DO $$ BEGIN
  ALTER TABLE push_subscriptions ADD CONSTRAINT push_subscriptions_jitter_check CHECK (jitter_s BETWEEN 0 AND 240);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Fill the offset from a hash of the endpoint whenever a row arrives without one.
CREATE OR REPLACE FUNCTION push_subscriptions_jitter() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.jitter_s IS NULL THEN
    NEW.jitter_s := ((hashtext(NEW.endpoint)::bigint % 241) + 241) % 241;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS push_subscriptions_jitter ON push_subscriptions;
CREATE TRIGGER push_subscriptions_jitter BEFORE INSERT ON push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION push_subscriptions_jitter();
UPDATE push_subscriptions SET jitter_s = ((hashtext(endpoint)::bigint % 241) + 241) % 241 WHERE jitter_s IS NULL;

-- The sender claims due rows in next_at order.
CREATE INDEX IF NOT EXISTS push_reminders_next_at ON push_reminders (next_at);
