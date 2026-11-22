-- ==============================================================================
-- Migration 007: Device Push Tokens for Expo & FCM Notifications
-- File: 20261102000007_device_push_tokens.sql
-- ==============================================================================

CREATE TABLE IF NOT EXISTS device_push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  device_token TEXT NOT NULL,
  platform VARCHAR(20) NOT NULL CHECK (platform IN ('IOS', 'ANDROID', 'WEB')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_profile_device_token UNIQUE (profile_id, device_token)
);

CREATE INDEX IF NOT EXISTS idx_device_push_tokens_profile ON device_push_tokens(profile_id);

ALTER TABLE device_push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_manage_own_push_tokens ON device_push_tokens
  FOR ALL TO authenticated
  USING (profile_id = auth.uid())
  WITH CHECK (profile_id = auth.uid());

CREATE POLICY service_role_push_tokens ON device_push_tokens
  FOR ALL TO service_role
  USING (true);
