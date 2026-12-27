-- Sign reminders (docs/PUSH.md "Sign reminders"): the sun sign a visitor chose for the morning
-- notification, so the server can write that day's colour, number and tip. One of the twelve slugs
-- or NULL; nothing else about the person. Additive only; safe to run twice.
-- Deploy order: this migration first, then the code (older code ignores the column).
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS sign text;
DO $$ BEGIN
  ALTER TABLE push_subscriptions ADD CONSTRAINT push_subscriptions_sign_check CHECK (sign IS NULL OR sign IN
    ('aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
