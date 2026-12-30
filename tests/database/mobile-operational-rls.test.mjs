import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createTestDatabase } from './db-test-helper.mjs';

describe('Mobile Operational RLS, Stop Arrivals & Security RPCs Suite', () => {
  let db;

  let orgId, schoolId, vehicleId, routeId, stop1Id, stop2Id;
  let driverProfileId, driverId, attendantProfileId, attendantId;
  let parentProfileId, guardianId, outsiderProfileId;
  let studentId, unlinkedStudentId, tripId;

  function sha256(val) {
    return crypto.createHash('sha256').update(val).digest('hex');
  }

  async function asUser(userId, callback) {
    if (userId) {
      await db.exec(`
        SET ROLE authenticated;
        SET "request.jwt.claim.sub" = '${userId}';
      `);
    } else {
      await db.exec(`
        SET ROLE anon;
        SET "request.jwt.claim.sub" = '';
      `);
    }
    try {
      return await callback();
    } finally {
      await db.exec(`RESET ROLE;`);
    }
  }

  before(async () => {
    db = await createTestDatabase();

    const orgRes = await db.query(`
      INSERT INTO organizations (name, slug, status)
      VALUES ('Mobile Test Trust', 'mobile-test-trust', 'ACTIVE') RETURNING id;
    `);
    orgId = orgRes.rows[0].id;

    const schRes = await db.query(`
      INSERT INTO schools (organization_id, name, code, latitude, longitude, contact_phone)
      VALUES ('${orgId}', 'Mobile Campus', 'MOB-01', 17.4485, 78.3908, '+914023114455') RETURNING id;
    `);
    schoolId = schRes.rows[0].id;

    const vehRes = await db.query(`
      INSERT INTO vehicles (organization_id, school_id, plate_number, passenger_capacity, status)
      VALUES ('${orgId}', '${schoolId}', 'TS09MOB01', 40, 'ACTIVE') RETURNING id;
    `);
    vehicleId = vehRes.rows[0].id;

    const routeRes = await db.query(`
      INSERT INTO routes (school_id, name, route_type, estimated_duration_minutes, total_distance_km)
      VALUES ('${schoolId}', 'Route M1', 'MORNING_PICKUP', 40, 10.5) RETURNING id;
    `);
    routeId = routeRes.rows[0].id;

    const s1 = await db.query(`
      INSERT INTO route_stops (route_id, sequence_index, stop_name, latitude, longitude, planned_arrival_time)
      VALUES ('${routeId}', 1, 'Stop Alpha', 17.4294, 78.4126, '07:15:00') RETURNING id;
    `);
    stop1Id = s1.rows[0].id;

    const s2 = await db.query(`
      INSERT INTO route_stops (route_id, sequence_index, stop_name, latitude, longitude, planned_arrival_time)
      VALUES ('${routeId}', 2, 'Stop Beta', 17.4485, 78.3908, '07:45:00') RETURNING id;
    `);
    stop2Id = s2.rows[0].id;

    // Driver
    const dp = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919877770001', 'Driver One', TRUE) RETURNING id;
    `);
    driverProfileId = dp.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${driverProfileId}', '${orgId}', '${schoolId}', 'DRIVER');
    `);
    const drv = await db.query(`
      INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash, verification_status)
      VALUES ('${driverProfileId}', '${orgId}', 'DL-MOB-01', '2030-01-01', '${sha256('4821')}', 'APPROVED') RETURNING id;
    `);
    driverId = drv.rows[0].id;

    // Attendant
    const ap = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919877770002', 'Attendant One', TRUE) RETURNING id;
    `);
    attendantProfileId = ap.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${attendantProfileId}', '${orgId}', '${schoolId}', 'ATTENDANT');
    `);
    const att = await db.query(`
      INSERT INTO attendants (profile_id, organization_id, employee_id, verification_status)
      VALUES ('${attendantProfileId}', '${orgId}', 'ATT-M1', 'APPROVED') RETURNING id;
    `);
    attendantId = att.rows[0].id;

    // Parent
    const pp = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919876543210', 'Parent One', TRUE) RETURNING id;
    `);
    parentProfileId = pp.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${parentProfileId}', '${orgId}', '${schoolId}', 'PRIMARY_PARENT');
    `);
    const gRes = await db.query(`INSERT INTO guardians (profile_id) VALUES ('${parentProfileId}') RETURNING id;`);
    guardianId = gRes.rows[0].id;

    // Outsider
    const op = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919899999999', 'Outsider User', TRUE) RETURNING id;
    `);
    outsiderProfileId = op.rows[0].id;

    // Students
    const st1 = await db.query(`
      INSERT INTO students (school_id, admission_number, first_name, last_name, grade, section, status)
      VALUES ('${schoolId}', 'MOB-STU-1', 'Aarav', 'Sharma', '4', 'A', 'ACTIVE') RETURNING id;
    `);
    studentId = st1.rows[0].id;
    await db.query(`
      INSERT INTO student_guardians (student_id, guardian_id, relationship_type, is_primary, receives_alerts)
      VALUES ('${studentId}', '${guardianId}', 'MOTHER', TRUE, TRUE);
    `);
    await db.query(`
      INSERT INTO student_route_assignments (student_id, morning_route_id, morning_pickup_stop_id)
      VALUES ('${studentId}', '${routeId}', '${stop1Id}');
    `);

    const st2 = await db.query(`
      INSERT INTO students (school_id, admission_number, first_name, last_name, grade, section, registration_token_hash, status)
      VALUES ('${schoolId}', 'MOB-STU-2', 'Diya', 'Patel', '3', 'B', '${sha256('SRT-DIYA-2026')}', 'ACTIVE') RETURNING id;
    `);
    unlinkedStudentId = st2.rows[0].id;

    // Active Trip
    const tr = await db.query(`
      INSERT INTO trips (school_id, route_id, vehicle_id, driver_id, attendant_id, trip_date, session_type, status, scheduled_start)
      VALUES ('${schoolId}', '${routeId}', '${vehicleId}', '${driverId}', '${attendantId}', CURRENT_DATE, 'MORNING', 'IN_PROGRESS', CURRENT_TIMESTAMP)
      RETURNING id;
    `);
    tripId = tr.rows[0].id;

    await db.query(`
      INSERT INTO trip_students (trip_id, student_id, route_stop_id, status)
      VALUES ('${tripId}', '${studentId}', '${stop1Id}', 'PENDING');
    `);

    // Temporary handover record for today
    await db.query(`
      INSERT INTO temporary_handover_records (student_id, authorized_date, trip_id, recipient_name, recipient_phone, pin_hash, status)
      VALUES ('${studentId}', CURRENT_DATE, '${tripId}', 'Kavita Neighbor', '+919811112222', '${sha256('7829')}', 'PENDING');
    `);
  });

  test('1. Attendant RLS: Can view assigned trip, vehicle, and student roster', async () => {
    const trips = await asUser(attendantProfileId, () =>
      db.query(`SELECT id FROM trips WHERE id = '${tripId}';`)
    );
    assert.equal(trips.rows.length, 1);

    const vehicles = await asUser(attendantProfileId, () =>
      db.query(`SELECT plate_number FROM vehicles WHERE id = '${vehicleId}';`)
    );
    assert.equal(vehicles.rows.length, 1);

    const roster = await asUser(attendantProfileId, () =>
      db.query(`SELECT student_id FROM trip_students WHERE trip_id = '${tripId}';`)
    );
    assert.equal(roster.rows.length, 1);
  });

  test('2. Stop Event Fan-Out: Driver notifies stop arrival and parent sees arrival + notification', async () => {
    const res = await asUser(driverProfileId, () =>
      db.query(`
        SELECT public.notify_stop_event(
          '${tripId}'::uuid,
          '${stop1Id}'::uuid,
          'ARRIVED',
          17.4294,
          78.4126,
          'Road No. 10 Junction, Jubilee Hills'
        ) AS payload;
      `)
    );
    assert.equal(res.rows[0].payload.success, true);
    assert.equal(res.rows[0].payload.notified_parents, 1);

    const parentArrivals = await asUser(parentProfileId, () =>
      db.query(`SELECT status, resolved_address FROM trip_stop_arrivals WHERE trip_id = '${tripId}';`)
    );
    assert.equal(parentArrivals.rows.length, 1);
    assert.equal(parentArrivals.rows[0].status, 'ARRIVED');

    const parentAlerts = await asUser(parentProfileId, () =>
      db.query(`SELECT title, body FROM notifications WHERE recipient_profile_id = '${parentProfileId}';`)
    );
    assert.equal(parentAlerts.rows.length, 1);
    assert.match(parentAlerts.rows[0].title, /Arrived at Your Stop/);

    // Outsider cannot read stop arrivals
    const outsiderArrivals = await asUser(outsiderProfileId, () =>
      db.query(`SELECT id FROM trip_stop_arrivals WHERE trip_id = '${tripId}';`)
    );
    assert.equal(outsiderArrivals.rows.length, 0);
  });

  test('3. Handover PIN RPC: Rejects wrong PIN and releases custody on valid PIN', async () => {
    const badRes = await asUser(attendantProfileId, () =>
      db.query(`SELECT public.verify_student_handover_pin('${tripId}'::uuid, '${studentId}'::uuid, '0000') AS res;`)
    );
    assert.equal(badRes.rows[0].res.verified, false);

    const goodRes = await asUser(attendantProfileId, () =>
      db.query(`SELECT public.verify_student_handover_pin('${tripId}'::uuid, '${studentId}'::uuid, '7829') AS res;`)
    );
    assert.equal(goodRes.rows[0].res.verified, true);
    assert.equal(goodRes.rows[0].res.recipient_name, 'Kavita Neighbor');

    const tsRes = await db.query(`SELECT status FROM trip_students WHERE trip_id = '${tripId}' AND student_id = '${studentId}';`);
    assert.equal(tsRes.rows[0].status, 'DROPPED');
  });

  test('4. Shift PIN RPC: Locks driver after 5 consecutive failures', async () => {
    await asUser(driverProfileId, async () => {
      const good = await db.query(`SELECT public.verify_driver_shift_pin('+919877770001', '4821') AS res;`);
      assert.equal(good.rows[0].res.success, true);

      for (let i = 1; i <= 4; i++) {
        const fail = await db.query(`SELECT public.verify_driver_shift_pin('+919877770001', '9999') AS res;`);
        assert.equal(fail.rows[0].res.success, false);
        assert.equal(fail.rows[0].res.locked, false);
        assert.equal(fail.rows[0].res.attempts_remaining, 5 - i);
      }

      const fifth = await db.query(`SELECT public.verify_driver_shift_pin('+919877770001', '9999') AS res;`);
      assert.equal(fifth.rows[0].res.success, false);
      assert.equal(fifth.rows[0].res.locked, true);

      // Even valid PIN is blocked once locked
      const blocked = await db.query(`SELECT public.verify_driver_shift_pin('+919877770001', '4821') AS res;`);
      assert.equal(blocked.rows[0].res.success, false);
      assert.equal(blocked.rows[0].res.locked, true);
    });
  });

  test('5. Claim Student RPC: Links student using valid SRT token', async () => {
    const badClaim = await asUser(outsiderProfileId, () =>
      db.query(`SELECT public.claim_student_with_token('MOB-STU-2', 'WRONG-TOKEN', 'MOTHER') AS res;`)
    );
    assert.equal(badClaim.rows[0].res.success, false);

    const goodClaim = await asUser(outsiderProfileId, () =>
      db.query(`SELECT public.claim_student_with_token('MOB-STU-2', 'SRT-DIYA-2026', 'MOTHER') AS res;`)
    );
    assert.equal(goodClaim.rows[0].res.success, true);
    assert.equal(goodClaim.rows[0].res.student.first_name, 'Diya');
  });
});
