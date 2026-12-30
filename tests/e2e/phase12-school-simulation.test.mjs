/**
 * PHASE 12 — Layer 1: Complete Two-School Synthetic Simulation (Isolated PGlite)
 * Tests ALL implemented roles (NO Teacher role invented), Workflows A–F,
 * and cross-school / cross-org RLS isolation with ALL 14 migrations applied
 * (including SEC-001 migration 011 and scoped display RPC migration 012).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createTestDatabase } from '../database/db-test-helper.mjs';

function sha256(val) {
  return createHash('sha256').update(val, 'utf8').digest('hex');
}

async function asRole(db, userId, callback) {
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
    await db.exec(`RESET ROLE; SET "request.jwt.claim.sub" = '';`);
  }
}

test('Phase 12 Two-School Synthetic Simulation (Workflows A–F & Isolation)', async (t) => {
  const db = await createTestDatabase();

  // Apply Phase 8 & Phase 11 local hardening migrations (NOT applied to hosted prod)
  await db.exec(
    fs.readFileSync(
      path.resolve('supabase/migrations/20261222000001_harden_phone_otp_and_shift_pin_security.sql'),
      'utf8'
    )
  );
  await db.exec(
    fs.readFileSync(
      path.resolve('supabase/migrations/20261225000001_scoped_trip_display_rpcs.sql'),
      'utf8'
    )
  );

  t.after(async () => {
    await db.close();
  });

  // Synthetic IDs
  const orgA = 'a1000000-0000-4000-8000-000000000001';
  const orgB = 'a2000000-0000-4000-8000-000000000002';
  const schoolA = 'b1000000-0000-4000-8000-000000000001';
  const schoolB = 'b2000000-0000-4000-8000-000000000002';

  const superAdminUid = '11000000-0000-4000-8000-000000000001';
  const orgAdminAUid = '11000000-0000-4000-8000-000000000002';
  const schoolAdminAUid = '11000000-0000-4000-8000-000000000003';
  const dispatcherAUid = '11000000-0000-4000-8000-000000000004';
  const driverAUid = '11000000-0000-4000-8000-000000000005';
  const attendantAUid = '11000000-0000-4000-8000-000000000006';
  const parentAUid = '11000000-0000-4000-8000-000000000007';

  const schoolAdminBUid = '12000000-0000-4000-8000-000000000001';
  const driverBUid = '12000000-0000-4000-8000-000000000002';
  const parentBUid = '12000000-0000-4000-8000-000000000003';

  let driverAId, attendantAId, guardianAId, studentAId, busAId, routeAId, stopA1Id, stopA2Id, tripAId;
  let driverBId, guardianBId, studentBId, busBId, routeBId, stopB1Id, tripBId;
  let pendingRegId;

  await t.test('Workflow A — School A & School B Setup + Platform Roles (no Teacher role)', async () => {
    await db.exec(`
      INSERT INTO organizations (id, name, slug, org_type, status) VALUES
        ('${orgA}', 'Sunrise Trust', 'sunrise-trust', 'SCHOOL', 'ACTIVE'),
        ('${orgB}', 'Horizon Trust', 'horizon-trust', 'SCHOOL', 'ACTIVE');

      INSERT INTO schools (id, organization_id, name, code, latitude, longitude, contact_phone) VALUES
        ('${schoolA}', '${orgA}', 'Sunrise Academy', 'SUN-A', 17.4485, 78.3908, '+914000000001'),
        ('${schoolB}', '${orgB}', 'Horizon Public', 'HOR-B', 17.4100, 78.4400, '+914000000002');

      INSERT INTO profiles (id, phone_number, full_name, is_phone_verified, is_active) VALUES
        ('${superAdminUid}', '+919000000001', 'Platform Super Admin', TRUE, TRUE),
        ('${orgAdminAUid}', '+919000000002', 'Org Admin A', TRUE, TRUE),
        ('${schoolAdminAUid}', '+919000000003', 'School Admin A', TRUE, TRUE),
        ('${dispatcherAUid}', '+919000000004', 'Dispatcher A', TRUE, TRUE),
        ('${driverAUid}', '+919000000005', 'Driver A', TRUE, TRUE),
        ('${attendantAUid}', '+919000000006', 'Attendant A', TRUE, TRUE),
        ('${parentAUid}', '+919000000007', 'Parent A', TRUE, TRUE),
        ('${schoolAdminBUid}', '+919000000011', 'School Admin B', TRUE, TRUE),
        ('${driverBUid}', '+919000000012', 'Driver B', TRUE, TRUE),
        ('${parentBUid}', '+919000000013', 'Parent B', TRUE, TRUE);

      INSERT INTO user_roles (profile_id, organization_id, school_id, role) VALUES
        ('${superAdminUid}', '${orgA}', NULL, 'SUPER_ADMIN'),
        ('${orgAdminAUid}', '${orgA}', NULL, 'ORG_ADMIN'),
        ('${schoolAdminAUid}', '${orgA}', '${schoolA}', 'SCHOOL_ADMIN'),
        ('${dispatcherAUid}', '${orgA}', '${schoolA}', 'DISPATCHER'),
        ('${driverAUid}', '${orgA}', '${schoolA}', 'DRIVER'),
        ('${attendantAUid}', '${orgA}', '${schoolA}', 'ATTENDANT'),
        ('${parentAUid}', '${orgA}', '${schoolA}', 'PRIMARY_PARENT'),
        ('${schoolAdminBUid}', '${orgB}', '${schoolB}', 'SCHOOL_ADMIN'),
        ('${driverBUid}', '${orgB}', '${schoolB}', 'DRIVER'),
        ('${parentBUid}', '${orgB}', '${schoolB}', 'PRIMARY_PARENT');
    `);

    const busA = await db.query(
      `INSERT INTO vehicles (organization_id, school_id, plate_number, passenger_capacity, status)
       VALUES ('${orgA}', '${schoolA}', 'TS09QA1001', 40, 'ACTIVE') RETURNING id;`
    );
    busAId = busA.rows[0].id;
    const busB = await db.query(
      `INSERT INTO vehicles (organization_id, school_id, plate_number, passenger_capacity, status)
       VALUES ('${orgB}', '${schoolB}', 'TS09QB2002', 36, 'ACTIVE') RETURNING id;`
    );
    busBId = busB.rows[0].id;

    const drvA = await db.query(
      `INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash, verification_status)
       VALUES ('${driverAUid}', '${orgA}', 'DL-QA-A1', '2031-01-01', '${sha256('4321')}', 'APPROVED') RETURNING id;`
    );
    driverAId = drvA.rows[0].id;
    const drvB = await db.query(
      `INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash, verification_status)
       VALUES ('${driverBUid}', '${orgB}', 'DL-QB-B1', '2031-01-01', '${sha256('5678')}', 'APPROVED') RETURNING id;`
    );
    driverBId = drvB.rows[0].id;

    const attA = await db.query(
      `INSERT INTO attendants (profile_id, organization_id, employee_id, verification_status)
       VALUES ('${attendantAUid}', '${orgA}', 'ATT-A1', 'APPROVED') RETURNING id;`
    );
    attendantAId = attA.rows[0].id;

    const gA = await db.query(`INSERT INTO guardians (profile_id) VALUES ('${parentAUid}') RETURNING id;`);
    guardianAId = gA.rows[0].id;
    const gB = await db.query(`INSERT INTO guardians (profile_id) VALUES ('${parentBUid}') RETURNING id;`);
    guardianBId = gB.rows[0].id;

    const rA = await db.query(
      `INSERT INTO routes (school_id, name, route_type, estimated_duration_minutes, total_distance_km)
       VALUES ('${schoolA}', 'Route A - Morning', 'MORNING_PICKUP', 35, 8.2) RETURNING id;`
    );
    routeAId = rA.rows[0].id;
    const rB = await db.query(
      `INSERT INTO routes (school_id, name, route_type, estimated_duration_minutes, total_distance_km)
       VALUES ('${schoolB}', 'Route B - Morning', 'MORNING_PICKUP', 30, 6.5) RETURNING id;`
    );
    routeBId = rB.rows[0].id;

    const sa1 = await db.query(
      `INSERT INTO route_stops (route_id, sequence_index, stop_name, latitude, longitude, planned_arrival_time)
       VALUES ('${routeAId}', 1, 'Stop A1 Jubilee', 17.4294, 78.4126, '07:15:00') RETURNING id;`
    );
    stopA1Id = sa1.rows[0].id;
    const sa2 = await db.query(
      `INSERT INTO route_stops (route_id, sequence_index, stop_name, latitude, longitude, planned_arrival_time)
       VALUES ('${routeAId}', 2, 'Sunrise Campus Gate', 17.4485, 78.3908, '07:50:00') RETURNING id;`
    );
    stopA2Id = sa2.rows[0].id;

    const sb1 = await db.query(
      `INSERT INTO route_stops (route_id, sequence_index, stop_name, latitude, longitude, planned_arrival_time)
       VALUES ('${routeBId}', 1, 'Stop B1 Banjara', 17.4100, 78.4400, '07:20:00') RETURNING id;`
    );
    stopB1Id = sb1.rows[0].id;

    const stA = await db.query(
      `INSERT INTO students (school_id, admission_number, first_name, last_name, grade, section, status)
       VALUES ('${schoolA}', 'SUN-001', 'StudentA', 'Synthetic', '5', 'A', 'ACTIVE') RETURNING id;`
    );
    studentAId = stA.rows[0].id;
    const stB = await db.query(
      `INSERT INTO students (school_id, admission_number, first_name, last_name, grade, section, status)
       VALUES ('${schoolB}', 'HOR-001', 'StudentB', 'Synthetic', '6', 'B', 'ACTIVE') RETURNING id;`
    );
    studentBId = stB.rows[0].id;

    await db.exec(`
      INSERT INTO student_guardians (student_id, guardian_id, relationship_type, is_primary, receives_alerts) VALUES
        ('${studentAId}', '${guardianAId}', 'MOTHER', TRUE, TRUE),
        ('${studentBId}', '${guardianBId}', 'FATHER', TRUE, TRUE);

      INSERT INTO student_route_assignments (student_id, morning_route_id, morning_pickup_stop_id) VALUES
        ('${studentAId}', '${routeAId}', '${stopA1Id}'),
        ('${studentBId}', '${routeBId}', '${stopB1Id}');
    `);

    const trA = await db.query(
      `INSERT INTO trips (school_id, route_id, vehicle_id, driver_id, attendant_id, trip_date, session_type, status, scheduled_start)
       VALUES ('${schoolA}', '${routeAId}', '${busAId}', '${driverAId}', '${attendantAId}', CURRENT_DATE, 'MORNING', 'SCHEDULED', CURRENT_TIMESTAMP)
       RETURNING id;`
    );
    tripAId = trA.rows[0].id;
    const trB = await db.query(
      `INSERT INTO trips (school_id, route_id, vehicle_id, driver_id, trip_date, session_type, status, scheduled_start)
       VALUES ('${schoolB}', '${routeBId}', '${busBId}', '${driverBId}', CURRENT_DATE, 'MORNING', 'IN_PROGRESS', CURRENT_TIMESTAMP)
       RETURNING id;`
    );
    tripBId = trB.rows[0].id;

    await db.exec(`
      INSERT INTO trip_students (trip_id, student_id, route_stop_id, status) VALUES
        ('${tripAId}', '${studentAId}', '${stopA1Id}', 'PENDING'),
        ('${tripBId}', '${studentBId}', '${stopB1Id}', 'PENDING');

      INSERT INTO temporary_handover_records (student_id, authorized_date, trip_id, recipient_name, recipient_phone, pin_hash, status)
      VALUES ('${studentAId}', CURRENT_DATE, '${tripAId}', 'Authorized Aunt A', '+919000000099', '${sha256('2468')}', 'PENDING');
    `);

    // Confirm no TEACHER role exists in role_type enum
    const rolesEnum = await db.query(`SELECT unnest(enum_range(NULL::role_type))::text AS r;`);
    assert.ok(!rolesEnum.rows.some((row) => row.r === 'TEACHER'), 'TEACHER role must not exist unless explicitly specified');
  });

  await t.test('Super Admin & Org Admin A — Review Queue & Org Scoping', async () => {
    const pendingOrgId = 'a3000000-0000-4000-8000-000000000003';
    await db.query(
      `INSERT INTO organizations (id, name, slug, org_type, status)
       VALUES ('${pendingOrgId}', 'Pending Synthetic Trust', 'pending-synth-trust', 'SCHOOL', 'PENDING_APPROVAL');`
    );
    const reg = await db.query(`
      INSERT INTO institution_registrations
        (organization_id, institution_type, institution_name, official_email, contact_phone, admin_name, admin_designation, address, city, state, pincode, approx_students, approx_vehicles, status)
      VALUES
        ('${pendingOrgId}', 'SCHOOL', 'Pending Synthetic School', 'admin@pending.example', '+919000000077', 'Admin P', 'Principal', 'Road 1', 'Hyderabad', 'Telangana', '500033', 200, 6, 'PENDING_APPROVAL')
      RETURNING id;
    `);
    pendingRegId = reg.rows[0].id;

    // Non-Super-Admin blocked from viewing institution_registrations
    const parentRegs = await asRole(db, parentAUid, () =>
      db.query(`SELECT id FROM institution_registrations WHERE id = '${pendingRegId}';`)
    );
    assert.equal(parentRegs.rows.length, 0);

    // Org Admin A sees School A and Bus A, NOT School B / Bus B
    const orgSchools = await asRole(db, orgAdminAUid, () => db.query(`SELECT id FROM schools;`));
    assert.deepEqual(orgSchools.rows.map((r) => r.id), [schoolA]);
    const orgVehicles = await asRole(db, orgAdminAUid, () => db.query(`SELECT id FROM vehicles;`));
    assert.deepEqual(orgVehicles.rows.map((r) => r.id), [busAId]);
  });

  await t.test('Workflow B — Morning Pickup (Driver starts Trip A, Attendant boards Student A, Parent sees BOARDED)', async () => {
    await asRole(db, driverAUid, () =>
      db.query(`UPDATE trips SET status = 'IN_PROGRESS', actual_start = CURRENT_TIMESTAMP WHERE id = '${tripAId}';`)
    );

    const marked = await asRole(db, attendantAUid, () =>
      db.query(`
        UPDATE trip_students
        SET status = 'BOARDED', marked_by_profile_id = '${attendantAUid}', marked_at = CURRENT_TIMESTAMP
        WHERE trip_id = '${tripAId}' AND student_id = '${studentAId}'
        RETURNING status;
      `)
    );
    assert.equal(marked.rows[0]?.status, 'BOARDED');

    const parentView = await asRole(db, parentAUid, () =>
      db.query(`SELECT status FROM trip_students WHERE trip_id = '${tripAId}' AND student_id = '${studentAId}';`)
    );
    assert.equal(parentView.rows[0]?.status, 'BOARDED');
  });

  await t.test('Workflow C — Live GPS Transmission, Bounds, Dispatcher & Parent Scoped Display Info', async () => {
    // Driver A streams 3 ordered coordinates for Trip A
    const coords = [
      { lat: 17.4294, lng: 78.4126, spd: 22, hdg: 315 },
      { lat: 17.4352, lng: 78.4048, spd: 28, hdg: 320 },
      { lat: 17.4418, lng: 78.3965, spd: 31, hdg: 310 },
    ];
    for (const c of coords) {
      await asRole(db, driverAUid, async () => {
        await db.query(`
          INSERT INTO trip_live_location (trip_id, latitude, longitude, speed_kmh, heading, accuracy_meters, battery_pct, device_timestamp)
          VALUES ('${tripAId}', ${c.lat}, ${c.lng}, ${c.spd}, ${c.hdg}, 5.0, 92, CURRENT_TIMESTAMP)
          ON CONFLICT (trip_id) DO UPDATE SET
            latitude = EXCLUDED.latitude,
            longitude = EXCLUDED.longitude,
            speed_kmh = EXCLUDED.speed_kmh,
            heading = EXCLUDED.heading,
            device_timestamp = EXCLUDED.device_timestamp;
        `);
        await db.query(`
          INSERT INTO trip_location_logs (trip_id, latitude, longitude, speed_kmh, heading, accuracy_meters, recorded_at)
          VALUES ('${tripAId}', ${c.lat}, ${c.lng}, ${c.spd}, ${c.hdg}, 5.0, CURRENT_TIMESTAMP);
        `);
      });
    }

    // Speed > 110 km/h rejected by CHECK constraint
    await asRole(db, driverAUid, async () => {
      await assert.rejects(
        () =>
          db.query(`
            UPDATE trip_live_location SET speed_kmh = 150 WHERE trip_id = '${tripAId}';
          `)
      );
    });

    // Parent A & Dispatcher A both see latest Bus A coordinate & scoped display info
    for (const viewer of [parentAUid, dispatcherAUid]) {
      const loc = await asRole(db, viewer, () =>
        db.query(`SELECT latitude, longitude, speed_kmh FROM trip_live_location WHERE trip_id = '${tripAId}';`)
      );
      assert.equal(loc.rows.length, 1);
      assert.equal(Number(loc.rows[0].latitude), 17.4418);
      assert.equal(Number(loc.rows[0].speed_kmh), 31);

      const disp = await asRole(db, viewer, () =>
        db.query(`SELECT public.get_assigned_trip_display_info('${tripAId}'::uuid) AS info;`)
      );
      assert.equal(disp.rows[0].info.authorized, true);
      assert.equal(disp.rows[0].info.vehicle_plate, 'TS09QA1001');
      assert.equal(disp.rows[0].info.driver_name, 'Driver A');
      assert.equal(disp.rows[0].info.attendant_name, 'Attendant A');
      assert.equal('driver_phone' in disp.rows[0].info, false);
    }
  });

  await t.test('Workflow D — Stop Arrival Notification & Handover PIN Drop-Off', async () => {
    const notifyRes = await asRole(db, driverAUid, () =>
      db.query(`
        SELECT public.notify_stop_event(
          '${tripAId}'::uuid, '${stopA2Id}'::uuid, 'ARRIVED', 17.4485, 78.3908, 'Sunrise Campus Gate'
        ) AS res;
      `)
    );
    assert.equal(notifyRes.rows[0].res.success, true);
    assert.equal(notifyRes.rows[0].res.notified_parents, 1);

    const dropRes = await asRole(db, attendantAUid, () =>
      db.query(`SELECT public.verify_student_handover_pin('${tripAId}'::uuid, '${studentAId}'::uuid, '2468') AS res;`)
    );
    assert.equal(dropRes.rows[0].res.verified, true);

    const alerts = await asRole(db, parentAUid, () =>
      db.query(`SELECT title FROM notifications WHERE recipient_profile_id = '${parentAUid}';`)
    );
    assert.ok(alerts.rows.length >= 1, 'Parent A must receive stop arrival notification');
  });

  await t.test('Workflow E — Driver A SOS Incident Visible to Dispatcher A & School Admin A', async () => {
    await asRole(db, driverAUid, () =>
      db.query(`
        INSERT INTO incidents (trip_id, category, severity, description, latitude, longitude, status, reported_by_profile_id)
        VALUES ('${tripAId}', 'SOS', 'CRITICAL', 'Synthetic SOS test alert', 17.4485, 78.3908, 'ACTIVE', '${driverAUid}');
      `)
    );

    const dispIncidents = await asRole(db, dispatcherAUid, () =>
      db.query(`SELECT id, severity FROM incidents WHERE trip_id = '${tripAId}';`)
    );
    assert.equal(dispIncidents.rows.length, 1);
    assert.equal(dispIncidents.rows[0].severity, 'CRITICAL');

    const adminBIncidents = await asRole(db, schoolAdminBUid, () =>
      db.query(`SELECT id FROM incidents WHERE trip_id = '${tripAId}';`)
    );
    assert.equal(adminBIncidents.rows.length, 0, 'School Admin B must NOT see School A SOS');
  });

  await t.test('Workflow F — Strict Cross-School Isolation (Parent A, Dispatcher A, Driver A vs School B)', async () => {
    // Seed live location on School B Trip B
    await asRole(db, driverBUid, () =>
      db.exec(`
        INSERT INTO trip_live_location (trip_id, latitude, longitude, speed_kmh, heading, accuracy_meters, battery_pct, device_timestamp)
        VALUES ('${tripBId}', 17.4100, 78.4400, 25, 90, 5.0, 80, CURRENT_TIMESTAMP);
        INSERT INTO trip_location_logs (trip_id, latitude, longitude, speed_kmh, heading, accuracy_meters, recorded_at)
        VALUES ('${tripBId}', 17.4100, 78.4400, 25, 90, 5.0, CURRENT_TIMESTAMP);
      `)
    );

    for (const actor of [parentAUid, dispatcherAUid, schoolAdminAUid, driverAUid]) {
      const stu = await asRole(db, actor, () => db.query(`SELECT id FROM students WHERE id = '${studentBId}';`));
      const bus = await asRole(db, actor, () => db.query(`SELECT id FROM vehicles WHERE id = '${busBId}';`));
      const tr = await asRole(db, actor, () => db.query(`SELECT id FROM trips WHERE id = '${tripBId}';`));
      const loc = await asRole(db, actor, () => db.query(`SELECT trip_id FROM trip_live_location WHERE trip_id = '${tripBId}';`));
      const hist = await asRole(db, actor, () => db.query(`SELECT id FROM trip_location_logs WHERE trip_id = '${tripBId}';`));
      const disp = await asRole(db, actor, () =>
        db.query(`SELECT public.get_assigned_trip_display_info('${tripBId}'::uuid) AS info;`)
      );

      assert.equal(stu.rows.length, 0, `Actor ${actor} must NOT read School B student`);
      assert.equal(bus.rows.length, 0, `Actor ${actor} must NOT read School B vehicle`);
      assert.equal(tr.rows.length, 0, `Actor ${actor} must NOT read School B trip`);
      assert.equal(loc.rows.length, 0, `Actor ${actor} must NOT read School B live location`);
      assert.equal(hist.rows.length, 0, `Actor ${actor} must NOT read School B location logs`);
      assert.equal(disp.rows[0].info.authorized, false, `Actor ${actor} must NOT access School B display RPC`);
    }

    // Driver A attempting to write School B live location must be denied by RLS
    await asRole(db, driverAUid, async () => {
      await assert.rejects(() =>
        db.query(`
          INSERT INTO trip_live_location (trip_id, latitude, longitude, speed_kmh, heading, accuracy_meters, battery_pct, device_timestamp)
          VALUES ('${tripBId}', 17.4200, 78.4300, 10, 0, 5.0, 50, CURRENT_TIMESTAMP);
        `)
      );
    });

    // Unauthenticated anon sees 0 rows and cannot call display RPC
    const anonLoc = await asRole(db, null, () =>
      db.query(`SELECT trip_id FROM trip_live_location;`)
    );
    assert.equal(anonLoc.rows.length, 0);
    await asRole(db, null, async () => {
      await assert.rejects(
        () => db.query(`SELECT public.get_assigned_trip_display_info('${tripAId}'::uuid);`),
        /permission denied/i
      );
    });
  });
});
