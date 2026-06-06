-- Migration 002: Add local authentication support
-- Adds password_hash column and makes github_id optional for users who register directly

-- Allow github_id to be null (email/password users won't have a GitHub ID)
ALTER TABLE users
  ALTER COLUMN github_id DROP NOT NULL;

-- Add unique constraint on email if not already present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_email_key' AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE (email);
  END IF;
END $$;

-- Add password_hash column for local auth (nullable — GitHub OAuth users won't have one)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash TEXT;
