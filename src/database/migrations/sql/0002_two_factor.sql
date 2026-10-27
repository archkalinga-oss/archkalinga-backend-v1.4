-- Optional email OTP challenge; pending challenges reuse revocable session identity.
ALTER TABLE users ADD COLUMN two_factor_enabled boolean NOT NULL DEFAULT false;
