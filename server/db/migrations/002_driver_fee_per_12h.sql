-- Biaya sopir dihitung per 12 jam (paket pelayanan), bukan per hari.
ALTER TABLE driver_fees RENAME COLUMN fee_per_day TO fee_per_12h;
ALTER TABLE bookings ADD COLUMN driver_shifts int CHECK (driver_shifts IS NULL OR driver_shifts > 0);  -- jumlah paket 12 jam
