/**
 * Phase 8 QA Security Regression Suite
 * Verifies:
 *   1. SEC-001 (P0): request_phone_otp and verify_phone_otp hardening migration
 *      revokes anon/authenticated EXECUTE and strips plaintext otp_code/push_tokens.
 *   2. SEC-005 (P1): verify_driver_shift_pin rejects unauthenticated callers and
 *      rejects plaintext PIN fallback when only SHA-256 hash should be accepted.
 *   3. SEC-001 (P0): Privileged admin roles (SUPER_ADMIN/SCHOOL_ADMIN) cannot be
 *      taken over via verify_phone_otp.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createTestDatabase } from './db-test-helper.mjs';

const MIGRATION_011_PATH = path.resolve(
  'supabase/migrations/20261222000001_harden_phone_otp_and_shift_pin_security.sql'
);

test('Phase 8 Security Regression: Phone OTP & Shift PIN Hardening', async (t) => {
  const db = await createTestDatabase();

  // Apply hardening migration 011 on top of baseline schema
  const migrationSql = fs.readFileSync(MIGRATION_011_PATH, 'utf8');
  await db.exec(migrationSql);

  // Also seed minimal test fixtures
  const orgId = 'a0000000-0000-4000-8000-000000000099';
  const schoolId = 'b0000000-0000-4000-8000-000000000099';
  const driverUid = '10000000-0000-4000-8000-000000000091';
  const adminUid = '10000000-0000-4000-8000-000000000092';

  await db.exec(`
    INSERT INTO organizations (id, name, slug, org_type, status)
    VALUES ('${orgId}', 'QA Test Org', 'qa-test-org', 'SCHOOL', 'ACTIVE')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO schools (id, organization_id, name, code, latitude, longitude, contact_phone)
    VALUES ('${schoolId}', '${orgId}', 'QA Campus', 'QA-01', 17.4485, 78.3908, '+914023114499')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO profiles (id, phone_number, full_name, is_phone_verified, is_active)
    VALUES
      ('${driverUid}', '+919800000091', 'QA Driver', TRUE, TRUE),
      ('${adminUid}', '+919800000092', 'QA SuperAdmin', TRUE, TRUE)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO user_roles (profile_id, organization_id, school_id, role)
    VALUES
      ('${driverUid}', '${orgId}', '${schoolId}', 'DRIVER'),
      ('${adminUid}', '${orgId}', '${schoolId}', 'SUPER_ADMIN')
    ON CONFLICT (profile_id, organization_id, role) DO NOTHING;

    INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash, verification_status)
    VALUES ('${driverUid}', '${orgId}', 'QA-DL-001', '2030-12-31', '1234', 'APPROVED')
    ON CONFLICT (profile_id) DO NOTHING;
  `);

  t.after(async () => {
    await db.close();
  });

  await t.test('1. anon CANNOT execute request_phone_otp or verify_phone_otp', async () => {
    await db.exec('SET ROLE anon;');
    await assert.rejects(
      () => db.query(`SELECT public.request_phone_otp('+919800000091')`),
      /permission denied/i
    );
    await assert.rejects(
      () => db.query(`SELECT public.verify_phone_otp('+919800000091', '123456')`),
      /permission denied/i
    );
    await db.exec('RESET ROLE;');
  });

  await t.test('2. authenticated CANNOT execute request_phone_otp or verify_phone_otp', async () => {
    await db.exec('SET ROLE authenticated;');
    await assert.rejects(
      () => db.query(`SELECT public.request_phone_otp('+919800000091')`),
      /permission denied/i
    );
    await assert.rejects(
      () => db.query(`SELECT public.verify_phone_otp('+919800000091', '123456')`),
      /permission denied/i
    );
    await db.exec('RESET ROLE;');
  });

  await t.test('3. request_phone_otp source code never emits otp_code, push_tokens, account_exists, or role_hint', async () => {
    const def = await db.query(
      `SELECT pg_get_functiondef(oid) AS src FROM pg_proc WHERE proname = 'request_phone_otp' LIMIT 1`
    );
    const src = def.rows[0]?.src || '';
    assert.ok(!src.includes("'otp_code'"), 'request_phone_otp must not return otp_code');
    assert.ok(!src.includes("'push_tokens'"), 'request_phone_otp must not return push_tokens');
    assert.ok(!src.includes("'account_exists'"), 'request_phone_otp must not enumerate account_exists');
    assert.ok(!src.includes("'role_hint'"), 'request_phone_otp must not leak role_hint');
  });

  await t.test('4. anon CANNOT brute-force verify_driver_shift_pin', async () => {
    await db.exec('SET ROLE anon;');
    await assert.rejects(
      () => db.query(`SELECT public.verify_driver_shift_pin('+919800000091', '1234')`),
      /permission denied/i
    );
    await db.exec('RESET ROLE;');
  });

  await t.test('5. verify_driver_shift_pin rejects plaintext PIN and accepts only SHA-256 hash', async () => {
    // Plaintext '1234' stored in shift_pin_hash must NOT match
    const plainRes = await db.query(`SELECT public.verify_driver_shift_pin('+919800000091', '1234') AS res`);
    assert.equal(plainRes.rows[0].res.success, false, 'Plaintext PIN fallback must be rejected');

    // Update to proper SHA-256 hash and reset failures
    const pinHash = createHash('sha256').update('1234', 'utf8').digest('hex');
    await db.query(
      `UPDATE drivers SET shift_pin_hash = $1, consecutive_pin_failures = 0, is_locked = FALSE WHERE profile_id = $2`,
      [pinHash, driverUid]
    );
    const hashedRes = await db.query(`SELECT public.verify_driver_shift_pin('+919800000091', '1234') AS res`);
    assert.equal(hashedRes.rows[0].res.success, true, 'Proper SHA-256 hashed PIN must succeed');
  });

  await t.test('6. verify_phone_otp source code blocks privileged admin roles', async () => {
    const def = await db.query(
      `SELECT pg_get_functiondef(oid) AS src FROM pg_proc WHERE proname = 'verify_phone_otp' LIMIT 1`
    );
    const src = def.rows[0]?.src || '';
    assert.ok(src.includes('SUPER_ADMIN'), 'Must block SUPER_ADMIN OTP takeover');
    assert.ok(src.includes('SCHOOL_ADMIN'), 'Must block SCHOOL_ADMIN OTP takeover');
    assert.ok(src.includes('ORG_ADMIN'), 'Must block ORG_ADMIN OTP takeover');
  });

  await t.test('7. get_assigned_trip_display_info exposes display metadata only to authorized callers (BUG-021/029)', async () => {
    const mig012 = fs.readFileSync(
      path.resolve('supabase/migrations/20261225000001_scoped_trip_display_rpcs.sql'),
      'utf8'
    );
    await db.exec(mig012);

    const attUid = '10000000-0000-4000-8000-000000000093';
    const parUid = '10000000-0000-4000-8000-000000000094';
    const outUid = '10000000-0000-4000-8000-000000000095';
    const vehId = 'c0000000-0000-4000-8000-000000000099';
    const routeId = 'd0000000-0000-4000-8000-000000000099';
    const stopId = 'e0000000-0000-4000-8000-000000000099';
    const drvId = '20000000-0000-4000-8000-000000000091';
    const attId = '20000000-0000-4000-8000-000000000092';
    const gId = '20000000-0000-4000-8000-000000000093';
    const stuId = '30000000-0000-4000-8000-000000000099';
    const tripId = '40000000-0000-4000-8000-000000000099';

    await db.exec(`
      INSERT INTO profiles (id, phone_number, full_name, is_phone_verified, is_active) VALUES
        ('${attUid}', '+919800000093', 'Lakshmi Devi', TRUE, TRUE),
        ('${parUid}', '+919800000094', 'Sunita Sharma', TRUE, TRUE),
        ('${outUid}', '+919800000095', 'Outsider', TRUE, TRUE)
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO attendants (id, profile_id, organization_id, employee_id, verification_status)
      VALUES ('${attId}', '${attUid}', '${orgId}', 'ATT-QA', 'APPROVED')
      ON CONFLICT (id) DO NOTHING;

      UPDATE drivers SET id = '${drvId}' WHERE profile_id = '${driverUid}';

      INSERT INTO vehicles (id, organization_id, school_id, plate_number, passenger_capacity, status)
      VALUES ('${vehId}', '${orgId}', '${schoolId}', 'TS09UA0001', 42, 'ACTIVE')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO routes (id, school_id, name, route_type, estimated_duration_minutes, total_distance_km)
      VALUES ('${routeId}', '${schoolId}', 'Route 101 QA', 'MORNING_PICKUP', 40, 10)
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO route_stops (id, route_id, sequence_index, stop_name, latitude, longitude, planned_arrival_time)
      VALUES ('${stopId}', '${routeId}', 1, 'Stop 1', 17.43, 78.41, '07:15:00')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO guardians (id, profile_id) VALUES ('${gId}', '${parUid}') ON CONFLICT (id) DO NOTHING;

      INSERT INTO students (id, school_id, admission_number, first_name, last_name, grade, section, status)
      VALUES ('${stuId}', '${schoolId}', 'QA-STU-01', 'Aarav', 'Sharma', '4', 'A', 'ACTIVE')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO student_guardians (student_id, guardian_id, relationship_type, is_primary, receives_alerts)
      VALUES ('${stuId}', '${gId}', 'MOTHER', TRUE, TRUE)
      ON CONFLICT DO NOTHING;

      INSERT INTO student_route_assignments (student_id, morning_route_id, morning_pickup_stop_id)
      VALUES ('${stuId}', '${routeId}', '${stopId}')
      ON CONFLICT DO NOTHING;

      INSERT INTO trips (id, school_id, route_id, vehicle_id, driver_id, attendant_id, trip_date, session_type, status, scheduled_start)
      VALUES ('${tripId}', '${schoolId}', '${routeId}', '${vehId}', '${drvId}', '${attId}', CURRENT_DATE, 'MORNING', 'SCHEDULED', CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO NOTHING;
    `);

    // anon revoked
    await db.exec('SET ROLE anon;');
    await assert.rejects(
      () => db.query(`SELECT public.get_assigned_trip_display_info('${tripId}'::uuid)`),
      /permission denied/i
    );
    await db.exec('RESET ROLE;');

    // Assigned driver sees attendant name (Lakshmi Devi)
    await db.exec(`SET ROLE authenticated; SET "request.jwt.claim.sub" = '${driverUid}';`);
    const drvRes = await db.query(`SELECT public.get_assigned_trip_display_info('${tripId}'::uuid) AS res`);
    assert.equal(drvRes.rows[0].res.authorized, true);
    assert.equal(drvRes.rows[0].res.attendant_name, 'Lakshmi Devi');
    assert.equal(drvRes.rows[0].res.vehicle_plate, 'TS09UA0001');
    await db.exec('RESET ROLE;');

    // Assigned parent sees vehicle plate + crew names (no private phones/emails)
    await db.exec(`SET ROLE authenticated; SET "request.jwt.claim.sub" = '${parUid}';`);
    const parRes = await db.query(`SELECT public.get_assigned_trip_display_info('${tripId}'::uuid) AS res`);
    assert.equal(parRes.rows[0].res.authorized, true);
    assert.equal(parRes.rows[0].res.vehicle_plate, 'TS09UA0001');
    assert.equal(parRes.rows[0].res.driver_name, 'QA Driver');
    assert.equal(parRes.rows[0].res.attendant_name, 'Lakshmi Devi');
    assert.equal('driver_phone' in parRes.rows[0].res, false);
    assert.equal('attendant_phone' in parRes.rows[0].res, false);
    await db.exec('RESET ROLE;');

    // Outsider denied
    await db.exec(`SET ROLE authenticated; SET "request.jwt.claim.sub" = '${outUid}';`);
    const outRes = await db.query(`SELECT public.get_assigned_trip_display_info('${tripId}'::uuid) AS res`);
    assert.equal(outRes.rows[0].res.authorized, false);
    await db.exec('RESET ROLE;');
  });

  await t.test('8. verify_driver_shift_pin blocks authenticated user targeting another driver (SEC-001)', async () => {
    await db.exec(`SET ROLE authenticated; SET "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000095';`);
    const crossRes = await db.query(`SELECT public.verify_driver_shift_pin('+919800000091', '1234') AS res`);
    assert.equal(crossRes.rows[0].res.success, false);
    assert.match(crossRes.rows[0].res.message, /Forbidden/i);

    // Anti-enumeration: non-existent phone returns identical Forbidden message to authenticated caller
    const nonExistentRes = await db.query(`SELECT public.verify_driver_shift_pin('+919899999999', '1234') AS res`);
    assert.equal(nonExistentRes.rows[0].res.success, false);
    assert.equal(nonExistentRes.rows[0].res.message, crossRes.rows[0].res.message);
    await db.exec('RESET ROLE;');
  });

  await t.test('9. complete_phone_otp_exchange & get_trip_guardian_push_tokens block anon, cross-user, and replay clobbering', async () => {
    // anon revoked on both RPCs
    await db.exec('SET ROLE anon;');
    await assert.rejects(
      () => db.query(`SELECT public.complete_phone_otp_exchange('00000000-0000-4000-8000-000000000001'::uuid)`),
      /permission denied/i
    );
    await assert.rejects(
      () => db.query(`SELECT public.get_trip_guardian_push_tokens('40000000-0000-4000-8000-000000000099'::uuid)`),
      /permission denied/i
    );
    await db.exec('RESET ROLE;');

    // Seed auth.users + challenge with prev_pw_hash for driverUid and verify replay preserves restored password
    const chId = '50000000-0000-4000-8000-000000000091';
    await db.exec(`
      CREATE TABLE IF NOT EXISTS auth.users (
        id UUID PRIMARY KEY,
        email TEXT,
        encrypted_password TEXT,
        updated_at TIMESTAMPTZ
      );

      INSERT INTO auth.users (id, email, encrypted_password)
      VALUES ('${driverUid}', 'qa.driver@schoolride.in', 'TEMP_OTP_SECRET_HASH')
      ON CONFLICT (id) DO UPDATE SET encrypted_password = 'TEMP_OTP_SECRET_HASH';

      INSERT INTO public.phone_otp_challenges (id, phone_number, otp_hash, salt, delivery_channel, expires_at, consumed_at, user_id, prev_pw_hash)
      VALUES ('${chId}', '+919800000091', 'hash', 'salt', 'SERVER_DISPATCHED', CURRENT_TIMESTAMP + INTERVAL '5 minutes', CURRENT_TIMESTAMP, '${driverUid}', 'ORIGINAL_BCRYPT_HASH')
      ON CONFLICT (id) DO NOTHING;
    `);

    // Wrong authenticated user cannot complete driver's OTP exchange or read trip push tokens
    await db.exec(`SET ROLE authenticated; SET "request.jwt.claim.sub" = '10000000-0000-4000-8000-000000000095';`);
    const wrongUserEx = await db.query(`SELECT public.complete_phone_otp_exchange('${chId}'::uuid) AS res`);
    assert.equal(wrongUserEx.rows[0].res.success, false);
    const wrongPush = await db.query(
      `SELECT public.get_trip_guardian_push_tokens('40000000-0000-4000-8000-000000000099'::uuid) AS res`
    );
    assert.equal(wrongPush.rows[0].res.success, false);
    assert.deepEqual(wrongPush.rows[0].res.tokens, []);
    await db.exec('RESET ROLE;');

    // Owner completes exchange once -> password restored; second replay -> idempotent, password NOT overwritten
    await db.exec(`SET ROLE authenticated; SET "request.jwt.claim.sub" = '${driverUid}';`);
    const firstEx = await db.query(`SELECT public.complete_phone_otp_exchange('${chId}'::uuid) AS res`);
    assert.equal(firstEx.rows[0].res.success, true);
    const secondEx = await db.query(`SELECT public.complete_phone_otp_exchange('${chId}'::uuid) AS res`);
    assert.equal(secondEx.rows[0].res.success, true);
    assert.equal(secondEx.rows[0].res.already_completed, true);
    await db.exec('RESET ROLE;');

    const pwRow = await db.query(`SELECT encrypted_password FROM auth.users WHERE id = $1`, [driverUid]);
    assert.equal(pwRow.rows[0].encrypted_password, 'ORIGINAL_BCRYPT_HASH');
  });
});
