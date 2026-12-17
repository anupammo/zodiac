-- Accounts (optional Google sign-in) and each account's synced app data.
-- Data is server-readable (decided 17 Dec 2026) and deleted with the account.
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  google_sub text NOT NULL UNIQUE,
  email text,
  name text,
  image text,
  -- Raised by "sign out on all devices"; sessions carrying an older value are refused.
  token_version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_data (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  bytes integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Notification subscriptions made while signed in, so deleting the account removes them too.
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS push_subscriptions_user_id ON push_subscriptions (user_id) WHERE user_id IS NOT NULL;
