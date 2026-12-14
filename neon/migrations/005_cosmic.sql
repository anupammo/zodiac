-- Astrology tracker: new reminder kinds (evening mantra, Monday week-ahead).
-- The retired health kinds stay allowed so existing rows remain valid; the sender skips them.
ALTER TABLE push_reminders DROP CONSTRAINT IF EXISTS push_reminders_kind_check;
ALTER TABLE push_reminders ADD CONSTRAINT push_reminders_kind_check
  CHECK (kind IN ('morning','mantra','log','week','recap','sky','water','meal','water2','move','winddown'));
