-- Visitor analytics events (one row per event).
-- Same fields the Netlify version stored as one JSON blob per event.
CREATE TABLE IF NOT EXISTS events (
    id           TEXT PRIMARY KEY,
    event        TEXT NOT NULL,
    timestamp    TEXT NOT NULL,              -- ISO 8601, UTC
    visitor_id   TEXT NOT NULL,
    session_id   TEXT NOT NULL,
    path         TEXT NOT NULL DEFAULT '/',
    title        TEXT NOT NULL DEFAULT '',
    referrer     TEXT NOT NULL DEFAULT 'Direct',
    target       TEXT NOT NULL DEFAULT '',
    value        REAL,
    device       TEXT NOT NULL DEFAULT '',
    browser      TEXT NOT NULL DEFAULT '',
    country      TEXT NOT NULL DEFAULT 'Unknown',
    country_code TEXT NOT NULL DEFAULT '',
    city         TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS events_timestamp ON events (timestamp);
-- Lets the report look up the handful of visitors it lists without reading
-- every event.
CREATE INDEX IF NOT EXISTS events_visitor ON events (visitor_id, timestamp);

-- Per-minute request counters for the soft rate limit. "key" is the kind of
-- request plus a one-way fingerprint of the visitor's address.
CREATE TABLE IF NOT EXISTS rate_limits (
    key          TEXT PRIMARY KEY,
    window_start INTEGER NOT NULL,
    count        INTEGER NOT NULL
);
