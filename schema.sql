-- D1 schema for Afrobeats & Happiness
CREATE TABLE IF NOT EXISTS signups (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  token          TEXT NOT NULL UNIQUE,        -- private; lets the browser add the optional answers
  code           TEXT NOT NULL UNIQUE,        -- public referral code (?ref=CODE)
  email          TEXT NOT NULL UNIQUE,
  first_name     TEXT,
  age_ok         INTEGER NOT NULL DEFAULT 0,
  phone          TEXT,
  sms_opt_in     INTEGER NOT NULL DEFAULT 0,
  sms_opt_in_at  TEXT,
  city           TEXT NOT NULL,               -- city they want the party in, or 'Write-in'
  write_in       TEXT,                        -- typed city when city = 'Write-in'
  birthday_month INTEGER,                     -- 1-12
  heard          TEXT,
  signups_count  INTEGER NOT NULL DEFAULT 1,  -- times this email signed up
  ref_by         TEXT,                        -- referral code of whoever shared the link
  utm_source     TEXT,
  utm_medium     TEXT,
  utm_campaign   TEXT,
  utm_content    TEXT,                        -- which ad / creative (first touch)
  fbclid         TEXT,                        -- Meta click id from the ad (first touch)
  landing        TEXT,                        -- page they signed up on: 'home', 'events' or a city slug like 'atlanta'
  geo_country    TEXT,
  geo_region     TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_signups_ref ON signups(ref_by);
CREATE INDEX IF NOT EXISTS idx_signups_city ON signups(city);
CREATE INDEX IF NOT EXISTS idx_signups_bmonth ON signups(birthday_month);

CREATE TABLE IF NOT EXISTS inquiries (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT NOT NULL,
  email          TEXT NOT NULL,
  phone          TEXT NOT NULL,
  occasion       TEXT,
  group_size     TEXT,
  preferred_date TEXT,
  notes          TEXT,
  utm_source     TEXT,
  utm_campaign   TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Existing databases (added Dec 2026):
--   ALTER TABLE signups ADD COLUMN utm_content TEXT;
--   ALTER TABLE signups ADD COLUMN fbclid TEXT;
--   ALTER TABLE signups ADD COLUMN landing TEXT;
