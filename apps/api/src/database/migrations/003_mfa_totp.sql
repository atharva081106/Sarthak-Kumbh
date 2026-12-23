-- Migration 003: TOTP MFA secret column for privileged accounts (PRD Section 9.3)
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret TEXT;
