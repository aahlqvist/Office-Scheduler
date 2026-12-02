CREATE TABLE IF NOT EXISTS bookings (
  id       TEXT PRIMARY KEY,
  date     TEXT NOT NULL,          -- YYYY-MM-DD
  name     TEXT NOT NULL,
  name_key TEXT NOT NULL,          -- lower-case name, for the duplicate check
  owner    TEXT NOT NULL,          -- SHA-256 of the booking browser's id
  created  TEXT NOT NULL,
  UNIQUE (date, name_key)
);
CREATE INDEX IF NOT EXISTS bookings_date ON bookings (date);
