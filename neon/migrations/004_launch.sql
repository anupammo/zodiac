-- Launch prep: shared rate limits and the feedback form. Additive only; safe to run twice.

-- Fixed-window hit counters. `bucket` is a daily-rotating hash, never an address.
CREATE TABLE IF NOT EXISTS rate_hits (
  bucket text NOT NULL CHECK (length(bucket) <= 64),
  window_start timestamptz NOT NULL,
  n integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);
CREATE INDEX IF NOT EXISTS rate_hits_window ON rate_hits (window_start);

-- Messages from the feedback form. Contact is optional and only kept if the person types it.
CREATE TABLE IF NOT EXISTS feedback (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  locale text NOT NULL CHECK (locale IN ('en','hi','bn')),
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  kind text NOT NULL CHECK (kind IN ('idea','problem','content','language','other')),
  message text NOT NULL CHECK (length(message) BETWEEN 3 AND 1500),
  contact text CHECK (length(contact) <= 120),
  source text NOT NULL DEFAULT '' CHECK (length(source) <= 32),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','seen','done'))
);
CREATE INDEX IF NOT EXISTS feedback_created ON feedback (created_at DESC);
