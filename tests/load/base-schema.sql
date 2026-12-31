-- Base tables that predate neon/migrations/002 (a replica of the production schema for local
-- load tests only; the later columns, tables and indexes come from neon/migrations/*.sql).
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text NOT NULL UNIQUE CHECK (endpoint LIKE 'https://%' AND length(endpoint) <= 1024),
  p256dh text NOT NULL CHECK (length(p256dh) <= 200),
  auth text NOT NULL CHECK (length(auth) <= 100),
  locale text NOT NULL CHECK (locale = ANY (ARRAY['en','hi','bn'])),
  tz text NOT NULL CHECK (length(tz) <= 64),
  last_test_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS push_reminders (
  subscription_id uuid NOT NULL REFERENCES push_subscriptions(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind = ANY (ARRAY['morning','water','meal','water2','move','log','winddown'])),
  local_time text NOT NULL CHECK (local_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  next_at timestamptz NOT NULL,
  last_sent_at timestamptz,
  PRIMARY KEY (subscription_id, kind)
);
