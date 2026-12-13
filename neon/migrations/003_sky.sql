-- Sprint 2: "sky" reminders (retrograde stations and eclipses, sent only on event days).
ALTER TABLE push_reminders DROP CONSTRAINT IF EXISTS push_reminders_kind_check;
ALTER TABLE push_reminders ADD CONSTRAINT push_reminders_kind_check
  CHECK (kind IN ('morning','water','meal','water2','move','log','winddown','recap','sky'));
