-- Push retention (docs/PUSH_STRATEGY.md §5, §9): devices where the app has not been
-- opened for 180 days are deleted by the sender. Additive only; safe to run twice.
CREATE INDEX IF NOT EXISTS push_subscriptions_last_open_at ON push_subscriptions (last_open_at);
