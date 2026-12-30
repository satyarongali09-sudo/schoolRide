/**
 * SEC-002 Web API Authorization & Validation Regression Tests
 * Validates security controls across all 5 protected routes without needing live secrets.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function read(relPath) {
  return fs.readFileSync(path.resolve(relPath), 'utf8');
}

test('SEC-002: admin/registrations enforces auth (401), SUPER_ADMIN (403), UUID/enum (400), and duplicate (409)', () => {
  const src = read('apps/web/src/app/api/v1/admin/registrations/route.ts');
  assert.ok(src.includes('status: 401'), 'Must return 401 unauthenticated');
  assert.ok(src.includes("eq('role', 'SUPER_ADMIN')"), 'Must require SUPER_ADMIN');
  assert.ok(src.includes('status: 403'), 'Must return 403 for non-super-admin');
  assert.ok(src.includes('UUID_RE.test'), 'Must validate registrationId UUID');
  assert.ok(src.includes('ALLOWED_REG_STATUSES'), 'Must validate status query param enum');
  assert.ok(src.includes('status: 409'), 'Must reject duplicate approve/reject with 409');
  assert.ok(src.includes('Malformed JSON body'), 'Must return 400 on malformed JSON');
});

test('SEC-002: institution/import authenticates BEFORE payload parsing and enforces cross-institution isolation', () => {
  const src = read('apps/web/src/app/api/v1/institution/import/route.ts');
  const authIdx = src.indexOf('serverSupabase.auth.getUser()');
  const jsonIdx = src.indexOf('await req.json()');
  assert.ok(authIdx > 0 && jsonIdx > 0 && authIdx < jsonIdx, 'Must authenticate before parsing JSON body');
  assert.ok(src.includes('status: 401'), 'Must return 401 unauthenticated');
  assert.ok(src.includes('status: 403'), 'Must return 403 on wrong role or cross-institution');
  assert.ok(src.includes('cannot import data into another institution'), 'Must block cross-institution imports');
  assert.ok(src.includes('Invalid schoolId UUID format'), 'Must validate schoolId UUID');
  assert.ok(src.includes('Maximum 5,000 rows'), 'Must bound import batch size');
  assert.ok(!src.includes('handover_pin_hash'), 'Must not reference nonexistent handover_pin_hash column');
});

test('SEC-002: notifications/dispatch enforces role, eventType enum, UUID validation, and tenant scope', () => {
  const src = read('apps/web/src/app/api/v1/notifications/dispatch/route.ts');
  assert.ok(src.includes('status: 401'), 'Must return 401 unauthenticated');
  assert.ok(src.includes('status: 403'), 'Must return 403 unauthorized');
  assert.ok(src.includes('ALLOWED_EVENTS'), 'Must validate eventType against allow-list');
  assert.ok(src.includes('recipientProfileIds.length > 200'), 'Must bound recipient count');
  assert.ok(src.includes('cannot dispatch notifications to users outside your institution'), 'Must enforce tenant scope');
  assert.ok(src.includes('Malformed JSON body'), 'Must return 400 on malformed JSON');
});

test('SEC-002: notifications/register-token & preferences enforce self-ownership (403) and auth (401)', () => {
  const tok = read('apps/web/src/app/api/v1/notifications/register-token/route.ts');
  assert.ok(tok.includes('status: 401'), 'register-token must return 401 unauthenticated');
  assert.ok(tok.includes('Malformed JSON body'), 'register-token must catch malformed JSON with 400');
  assert.ok(tok.includes('profileId && profileId !== user.id'), 'register-token must enforce self-ownership');
  assert.ok(tok.includes('status: 403'), 'register-token must return 403 for another user');

  const prefs = read('apps/web/src/app/api/v1/notifications/preferences/route.ts');
  assert.ok(prefs.includes('status: 401'), 'preferences must return 401 unauthenticated');
  assert.ok(prefs.includes('Malformed JSON body'), 'preferences POST must catch malformed JSON with 400');
  assert.ok(prefs.includes('requestedProfileId && requestedProfileId !== user.id'), 'GET preferences must enforce self-ownership');
  assert.ok(prefs.includes('body?.profileId && body.profileId !== user.id'), 'POST preferences must enforce self-ownership');
  assert.ok(prefs.includes('status: 403'), 'preferences must return 403 for another user');
});

test('SEC-001: migration 011 binds verify_driver_shift_pin to auth.uid() and prevents replay/enumeration', () => {
  const sql = read('supabase/migrations/20261222000001_harden_phone_otp_and_shift_pin_security.sql');
  assert.ok(sql.includes('auth.uid() IS NOT NULL AND v_profile.id <> auth.uid()'), 'Must prevent cross-driver Shift PIN lockout');
  assert.ok(sql.includes('auth.uid() IS NOT NULL AND NOT FOUND'), 'Must prevent cross-driver Shift PIN phone enumeration');
  assert.ok(sql.includes('exchange_completed_at'), 'Must prevent complete_phone_otp_exchange replay password clobbering');
  assert.ok(!sql.includes('OR v_driver.shift_pin_hash = p_pin'), 'Must not contain plaintext PIN fallback');
});
