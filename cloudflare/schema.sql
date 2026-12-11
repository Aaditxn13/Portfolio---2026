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
