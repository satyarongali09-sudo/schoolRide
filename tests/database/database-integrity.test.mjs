import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from './db-test-helper.mjs';

describe('Database Integrity & Business Rules Suite', () => {
  let db;

  before(async () => {
    db = await createTestDatabase();
  });

  test('1. Migration application & core table creation', async () => {
    const res = await db.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);
    const tables = res.rows.map((r) => r.table_name);

    const expected = [
      'organizations',
      'schools',
      'profiles',
      'user_roles',
      'students',
      'guardians',
      'student_guardians',
      'student_emergency_contacts',
      'authorized_pickup_persons',
      'temporary_handover_records',
      'vehicles',
      'vehicle_documents',
      'drivers',
      'attendants',
      'routes',
      'route_stops',
      'student_route_assignments',
      'trips',
      'trip_live_location',
      'trip_location_logs',
      'trip_students',
      'student_absences',
      'temporary_stop_changes',
      'incidents',
      'emergency_campus_closures',
      'notifications',
      'audit_logs',
    ];

    for (const exp of expected) {
      assert.ok(tables.includes(exp), `Expected table ${exp} to exist in database`);
    }
  });

  test('2. Foreign Key Constraint: Rejects orphan student with invalid school_id', async () => {
    await assert.rejects(
      async () => {
        await db.query(`
          INSERT INTO students (id, school_id, admission_number, first_name, last_name, grade, section)
          VALUES (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'ADM-999', 'Test', 'Child', '1', 'A');
        `);
      },
      /violates foreign key constraint/,
      'Should reject insert with non-existent school_id'
    );
  });

  test('3. Unique Constraint: Rejects duplicate admission_number within the same school', async () => {
    // Create valid organization & school
    const orgRes = await db.query(`
      INSERT INTO organizations (name, slug) 
      VALUES ('Delhi Public Society', 'dps-main') 
      RETURNING id;
    `);
    const orgId = orgRes.rows[0].id;

    const schoolRes = await db.query(`
      INSERT INTO schools (organization_id, name, code, latitude, longitude, contact_phone)
      VALUES ('${orgId}', 'DPS Gachibowli', 'DPS-GACH-01', 17.4482, 78.3758, '+919876543210')
      RETURNING id;
    `);
    const schoolId = schoolRes.rows[0].id;

    // Insert first student
    await db.query(`
      INSERT INTO students (school_id, admission_number, first_name, last_name, grade, section)
      VALUES ('${schoolId}', 'DPS-2026-101', 'Aarav', 'Sharma', '4', 'B');
    `);

    // Insert duplicate student in same school
    await assert.rejects(
      async () => {
        await db.query(`
          INSERT INTO students (school_id, admission_number, first_name, last_name, grade, section)
          VALUES ('${schoolId}', 'DPS-2026-101', 'Clone', 'Child', '5', 'A');
        `);
      },
      /uq_student_school_admission|unique constraint/i,
      'Should reject duplicate admission number within same school'
    );
  });

  test('4. Check Constraint: Speed bounds on trip_live_location (<= 110 km/h)', async () => {
    // Setup trip dependencies
    const org = await db.query(`SELECT id FROM organizations LIMIT 1;`);
    const school = await db.query(`SELECT id FROM schools LIMIT 1;`);
    const orgId = org.rows[0].id;
    const schoolId = school.rows[0].id;

    const vehicleRes = await db.query(`
      INSERT INTO vehicles (organization_id, plate_number, passenger_capacity)
      VALUES ('${orgId}', 'TS09UA9999', 40)
      RETURNING id;
    `);
    const vehicleId = vehicleRes.rows[0].id;

    const profileRes = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name)
      VALUES (gen_random_uuid(), '+919888877777', 'Driver Ramesh')
      RETURNING id;
    `);
    const profileId = profileRes.rows[0].id;

    const driverRes = await db.query(`
      INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash)
      VALUES ('${profileId}', '${orgId}', 'DL-TS-2026-1122', '2030-01-01', 'hash123')
      RETURNING id;
    `);
    const driverId = driverRes.rows[0].id;

    const routeRes = await db.query(`
      INSERT INTO routes (school_id, name, estimated_duration_minutes)
      VALUES ('${schoolId}', 'Route 10', 45)
      RETURNING id;
    `);
    const routeId = routeRes.rows[0].id;

    const tripRes = await db.query(`
      INSERT INTO trips (school_id, route_id, vehicle_id, driver_id, trip_date, session_type, scheduled_start)
      VALUES ('${schoolId}', '${routeId}', '${vehicleId}', '${driverId}', '2026-11-03', 'MORNING', CURRENT_TIMESTAMP)
      RETURNING id;
    `);
    const tripId = tripRes.rows[0].id;

    // Reject speed > 110 km/h
    await assert.rejects(
      async () => {
        await db.query(`
          INSERT INTO trip_live_location (trip_id, latitude, longitude, speed_kmh, heading, accuracy_meters, battery_pct, device_timestamp)
          VALUES ('${tripId}', 17.448, 78.375, 125.0, 180.0, 5.0, 80, CURRENT_TIMESTAMP);
        `);
      },
      /chk_live_speed/,
      'Should reject speed exceeding 110 km/h'
    );
  });

  test('5. Trigger: Vehicle document expiry automatically grounds vehicle', async () => {
    const org = await db.query(`SELECT id FROM organizations LIMIT 1;`);
    const orgId = org.rows[0].id;

    // Create active vehicle
    const vRes = await db.query(`
      INSERT INTO vehicles (organization_id, plate_number, passenger_capacity, status)
      VALUES ('${orgId}', 'TS09UB1111', 32, 'ACTIVE')
      RETURNING id;
    `);
    const vehicleId = vRes.rows[0].id;

    // Add expired fitness certificate
    await db.query(`
      INSERT INTO vehicle_documents (vehicle_id, document_type, document_number, expiry_date, document_url)
      VALUES ('${vehicleId}', 'FITNESS_CERTIFICATE', 'FC-99988', '2020-01-01', 'https://docs.schoolride.in/fc.pdf');
    `);

    // Verify vehicle was automatically transitioned to 'GROUNDED'
    const checkRes = await db.query(`SELECT status FROM vehicles WHERE id = '${vehicleId}';`);
    assert.equal(checkRes.rows[0].status, 'GROUNDED', 'Vehicle with expired FC must be GROUNDED');
  });

  test('6. Trigger: Cross-School Route Assignment Prevention', async () => {
    const org = await db.query(`SELECT id FROM organizations LIMIT 1;`);
    const orgId = org.rows[0].id;

    // Create School B
    const sBRes = await db.query(`
      INSERT INTO schools (organization_id, name, code, latitude, longitude, contact_phone)
      VALUES ('${orgId}', 'DPS Miyapur', 'DPS-MIYA-02', 17.4982, 78.3558, '+919876543299')
      RETURNING id;
    `);
    const schoolBId = sBRes.rows[0].id;

    // Create Route belonging to School B
    const rBRes = await db.query(`
      INSERT INTO routes (school_id, name, estimated_duration_minutes)
      VALUES ('${schoolBId}', 'Miyapur Route 1', 30)
      RETURNING id;
    `);
    const routeBId = rBRes.rows[0].id;

    // Get a student from School A
    const studentA = await db.query(`SELECT id FROM students LIMIT 1;`);
    const studentAId = studentA.rows[0].id;

    // Attempt to assign School B's route to School A's student
    await assert.rejects(
      async () => {
        await db.query(`
          INSERT INTO student_route_assignments (student_id, morning_route_id)
          VALUES ('${studentAId}', '${routeBId}');
        `);
      },
      /Cross-School Assignment Violation/,
      'Must reject assigning a route from School B to a student enrolled in School A'
    );
  });

  test('7. Trigger: Single Primary Guardian Exclusivity Enforcement', async () => {
    const student = await db.query(`SELECT id FROM students LIMIT 1;`);
    const studentId = student.rows[0].id;

    // Create two guardians
    const g1Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name) VALUES (gen_random_uuid(), '+919877771111', 'Father') RETURNING id;
    `);
    const g2Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name) VALUES (gen_random_uuid(), '+919877772222', 'Mother') RETURNING id;
    `);

    const guard1 = await db.query(`INSERT INTO guardians (profile_id) VALUES ('${g1Res.rows[0].id}') RETURNING id;`);
    const guard2 = await db.query(`INSERT INTO guardians (profile_id) VALUES ('${g2Res.rows[0].id}') RETURNING id;`);

    // Assign Guardian 1 as primary
    await db.query(`
      INSERT INTO student_guardians (student_id, guardian_id, relationship_type, is_primary)
      VALUES ('${studentId}', '${guard1.rows[0].id}', 'FATHER', TRUE);
    `);

    // Assign Guardian 2 as primary
    await db.query(`
      INSERT INTO student_guardians (student_id, guardian_id, relationship_type, is_primary)
      VALUES ('${studentId}', '${guard2.rows[0].id}', 'MOTHER', TRUE);
    `);

    // Verify Guardian 1 was automatically demoted to is_primary = FALSE
    const check1 = await db.query(`SELECT is_primary FROM student_guardians WHERE guardian_id = '${guard1.rows[0].id}';`);
    const check2 = await db.query(`SELECT is_primary FROM student_guardians WHERE guardian_id = '${guard2.rows[0].id}';`);

    assert.equal(check1.rows[0].is_primary, false, 'Guardian 1 should be demoted');
    assert.equal(check2.rows[0].is_primary, true, 'Guardian 2 should be the sole primary guardian');
  });

  test('8. Trigger: Immutable Audit Logs (Append-Only Enforced)', async () => {
    const org = await db.query(`SELECT id FROM organizations LIMIT 1;`);
    const orgId = org.rows[0].id;

    // Insert an audit log entry
    const auditRes = await db.query(`
      INSERT INTO audit_logs (organization_id, action, entity_name, entity_id)
      VALUES ('${orgId}', 'STUDENT_CREATED', 'students', 'test-id')
      RETURNING id;
    `);
    const auditId = auditRes.rows[0].id;

    // Attempt to UPDATE the audit log entry
    await assert.rejects(
      async () => {
        await db.query(`UPDATE audit_logs SET action = 'TAMPERED' WHERE id = ${auditId};`);
      },
      /Security Violation: audit_logs is append-only/,
      'Must reject UPDATE on audit_logs'
    );

    // Attempt to DELETE the audit log entry
    await assert.rejects(
      async () => {
        await db.query(`DELETE FROM audit_logs WHERE id = ${auditId};`);
      },
      /Security Violation: audit_logs is append-only/,
      'Must reject DELETE on audit_logs'
    );
  });
});
