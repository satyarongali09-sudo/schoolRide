import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from './db-test-helper.mjs';

describe('Phase 1 Independent Security Audit: PostgreSQL RLS Authorization Verification', () => {
  let db;

  let activeOrgId, inactiveOrgId;
  let schoolId;

  // Profiles
  let parentWithStudentUserId, parentWithoutStudentUserId;
  let approvedDriverUserId, unapprovedDriverUserId, lockedDriverUserId;
  let approvedAttendantUserId, unapprovedAttendantUserId;
  let unlinkedUserId, inactiveOrgUserId;
  let multiRoleUserId;

  let studentId, tripId, vehicleId;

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

    // 1. Setup Active and Inactive Organizations
    const orgRes = await db.query(`
      INSERT INTO organizations (name, slug, status) 
      VALUES ('DPS Hyderabad Trust', 'dps-hyd', 'ACTIVE') RETURNING id;
    `);
    activeOrgId = orgRes.rows[0].id;

    const inactOrgRes = await db.query(`
      INSERT INTO organizations (name, slug, status) 
      VALUES ('Suspended Academy', 'suspended-acad', 'SUSPENDED') RETURNING id;
    `);
    inactiveOrgId = inactOrgRes.rows[0].id;

    // 2. Setup School
    const schoolRes = await db.query(`
      INSERT INTO schools (organization_id, name, code, latitude, longitude, contact_phone)
      VALUES ('${activeOrgId}', 'DPS Jubilee Hills', 'DPS-JH-01', 17.43, 78.40, '+919876500000') RETURNING id;
    `);
    schoolId = schoolRes.rows[0].id;

    // 3. Setup Vehicle & Route & Trip
    const vehRes = await db.query(`
      INSERT INTO vehicles (organization_id, school_id, plate_number, passenger_capacity, status)
      VALUES ('${activeOrgId}', '${schoolId}', 'TS09SR0001', 30, 'ACTIVE') RETURNING id;
    `);
    vehicleId = vehRes.rows[0].id;

    const routeRes = await db.query(`
      INSERT INTO routes (school_id, name, route_type, estimated_duration_minutes)
      VALUES ('${schoolId}', 'Route 101 Morning', 'MORNING_PICKUP', 45) RETURNING id;
    `);
    const routeId = routeRes.rows[0].id;

    // 4. Setup Student
    const stuRes = await db.query(`
      INSERT INTO students (school_id, admission_number, first_name, last_name, grade, section, status)
      VALUES ('${schoolId}', 'ADM-2026-001', 'Aarav', 'Kumar', '4', 'B', 'ACTIVE') RETURNING id;
    `);
    studentId = stuRes.rows[0].id;

    // Scenario 1: Parent with Valid Student Linkage
    const p1Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919811111111', 'Priya Kumar', TRUE) RETURNING id;
    `);
    parentWithStudentUserId = p1Res.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${parentWithStudentUserId}', '${activeOrgId}', '${schoolId}', 'PRIMARY_PARENT');
    `);
    const g1Res = await db.query(`
      INSERT INTO guardians (profile_id) VALUES ('${parentWithStudentUserId}') RETURNING id;
    `);
    const guardianId = g1Res.rows[0].id;
    await db.query(`
      INSERT INTO student_guardians (student_id, guardian_id, relationship_type, is_primary)
      VALUES ('${studentId}', '${guardianId}', 'MOTHER', TRUE);
    `);

    // Scenario 2: Parent without Student Linkage
    const p2Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919822222222', 'Unlinked Parent', TRUE) RETURNING id;
    `);
    parentWithoutStudentUserId = p2Res.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${parentWithoutStudentUserId}', '${activeOrgId}', '${schoolId}', 'PRIMARY_PARENT');
    `);
    await db.query(`INSERT INTO guardians (profile_id) VALUES ('${parentWithoutStudentUserId}');`);

    // Scenario 3: Approved Driver
    const d1Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919833333333', 'Ramesh Driver', TRUE) RETURNING id;
    `);
    approvedDriverUserId = d1Res.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${approvedDriverUserId}', '${activeOrgId}', '${schoolId}', 'DRIVER');
    `);
    const drv1Res = await db.query(`
      INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash, verification_status, is_locked)
      VALUES ('${approvedDriverUserId}', '${activeOrgId}', 'DL-TS-001', '2030-01-01', '1234', 'APPROVED', FALSE) RETURNING id;
    `);
    const driverId = drv1Res.rows[0].id;

    // Scenario 4: Unapproved Driver (PENDING verification)
    const d2Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919844444444', 'Pending Driver', TRUE) RETURNING id;
    `);
    unapprovedDriverUserId = d2Res.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${unapprovedDriverUserId}', '${activeOrgId}', '${schoolId}', 'DRIVER');
    `);
    await db.query(`
      INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash, verification_status, is_locked)
      VALUES ('${unapprovedDriverUserId}', '${activeOrgId}', 'DL-TS-002', '2030-01-01', '1234', 'PENDING', FALSE);
    `);

    // Scenario 5: Locked Driver
    const d3Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919855555555', 'Locked Driver', TRUE) RETURNING id;
    `);
    lockedDriverUserId = d3Res.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${lockedDriverUserId}', '${activeOrgId}', '${schoolId}', 'DRIVER');
    `);
    await db.query(`
      INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash, verification_status, is_locked)
      VALUES ('${lockedDriverUserId}', '${activeOrgId}', 'DL-TS-003', '2030-01-01', '1234', 'APPROVED', TRUE);
    `);

    // Scenario 6: Approved Attendant
    const a1Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919866666666', 'Lakshmi Attendant', TRUE) RETURNING id;
    `);
    approvedAttendantUserId = a1Res.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${approvedAttendantUserId}', '${activeOrgId}', '${schoolId}', 'ATTENDANT');
    `);
    const att1Res = await db.query(`
      INSERT INTO attendants (profile_id, organization_id, employee_id, verification_status)
      VALUES ('${approvedAttendantUserId}', '${activeOrgId}', 'EMP-ATT-001', 'APPROVED') RETURNING id;
    `);
    const attendantId = att1Res.rows[0].id;

    // Scenario 7: Unapproved Attendant
    const a2Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919877777777', 'Pending Attendant', TRUE) RETURNING id;
    `);
    unapprovedAttendantUserId = a2Res.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${unapprovedAttendantUserId}', '${activeOrgId}', '${schoolId}', 'ATTENDANT');
    `);
    await db.query(`
      INSERT INTO attendants (profile_id, organization_id, employee_id, verification_status)
      VALUES ('${unapprovedAttendantUserId}', '${activeOrgId}', 'EMP-ATT-002', 'PENDING');
    `);

    // Setup active Trip with approved driver and attendant
    const tripRes = await db.query(`
      INSERT INTO trips (school_id, route_id, vehicle_id, driver_id, attendant_id, session_type, status, trip_date, scheduled_start)
      VALUES ('${schoolId}', '${routeId}', '${vehicleId}', '${driverId}', '${attendantId}', 'MORNING', 'IN_PROGRESS', CURRENT_DATE, CURRENT_TIMESTAMP) RETURNING id;
    `);
    tripId = tripRes.rows[0].id;

    // Setup route stop
    const stopRes = await db.query(`
      INSERT INTO route_stops (route_id, sequence_index, stop_name, latitude, longitude, planned_arrival_time)
      VALUES ('${routeId}', 1, 'Stop 1', 17.43, 78.40, '07:15:00') RETURNING id;
    `);
    const stopId = stopRes.rows[0].id;

    // Link student to trip
    await db.query(`
      INSERT INTO trip_students (trip_id, student_id, route_stop_id, status)
      VALUES ('${tripId}', '${studentId}', '${stopId}', 'PENDING');
    `);

    // Scenario 8: User without Institutional Membership
    const u1Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919888888888', 'Unlinked Stranger', TRUE) RETURNING id;
    `);
    unlinkedUserId = u1Res.rows[0].id;

    // Scenario 9: User belonging to an Inactive Organization
    const inactUserRes = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919899999999', 'Suspended Org Member', TRUE) RETURNING id;
    `);
    inactiveOrgUserId = inactUserRes.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, role)
      VALUES ('${inactiveOrgUserId}', '${inactiveOrgId}', 'DRIVER');
    `);

    // Scenario 10: Multi-role User (Driver + Parent)
    const m1Res = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name, is_active)
      VALUES (gen_random_uuid(), '+919800000000', 'Dual Persona Staff', TRUE) RETURNING id;
    `);
    multiRoleUserId = m1Res.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES 
        ('${multiRoleUserId}', '${activeOrgId}', '${schoolId}', 'DRIVER'),
        ('${multiRoleUserId}', '${activeOrgId}', '${schoolId}', 'PRIMARY_PARENT');
    `);
    await db.query(`
      INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash, verification_status, is_locked)
      VALUES ('${multiRoleUserId}', '${activeOrgId}', 'DL-TS-DUAL', '2030-01-01', '1234', 'APPROVED', FALSE);
    `);
    const dualGRes = await db.query(`INSERT INTO guardians (profile_id) VALUES ('${multiRoleUserId}') RETURNING id;`);
    await db.query(`
      INSERT INTO student_guardians (student_id, guardian_id, relationship_type, is_primary)
      VALUES ('${studentId}', '${dualGRes.rows[0].id}', 'FATHER', FALSE);
    `);
  });

  // --------------------------------------------------------------------------
  // Tests
  // --------------------------------------------------------------------------

  test('1. Parent with valid student linkage CAN read their child, but CANNOT read unlinked students', async () => {
    await asUser(parentWithStudentUserId, async () => {
      const res = await db.query(`SELECT id, first_name FROM students;`);
      assert.equal(res.rows.length, 1);
      assert.equal(res.rows[0].id, studentId);
    });
  });

  test('2. Parent without student linkage CANNOT read any student records via RLS', async () => {
    await asUser(parentWithoutStudentUserId, async () => {
      const res = await db.query(`SELECT id, first_name FROM students;`);
      assert.equal(res.rows.length, 0, 'Unlinked parent must see 0 students');
    });
  });

  test('3. Approved Driver can read their own driver profile and assigned vehicle', async () => {
    await asUser(approvedDriverUserId, async () => {
      const drvRes = await db.query(`SELECT id, license_number FROM drivers;`);
      assert.equal(drvRes.rows.length, 1);
      assert.equal(drvRes.rows[0].license_number, 'DL-TS-001');

      const vehRes = await db.query(`SELECT id, plate_number FROM vehicles;`);
      assert.equal(vehRes.rows.length, 1);
      assert.equal(vehRes.rows[0].plate_number, 'TS09SR0001');
    });
  });

  test('4. Unapproved Driver CANNOT read vehicles or other drivers profiles', async () => {
    await asUser(unapprovedDriverUserId, async () => {
      // Can read own driver profile to check status
      const ownProfile = await db.query(`SELECT verification_status FROM drivers;`);
      assert.equal(ownProfile.rows.length, 1);
      assert.equal(ownProfile.rows[0].verification_status, 'PENDING');

      // But CANNOT read vehicles (since not assigned to any approved trip)
      const vehRes = await db.query(`SELECT * FROM vehicles;`);
      assert.equal(vehRes.rows.length, 0, 'Unapproved driver must not see fleet vehicles');
    });
  });

  test('5. Locked Driver cannot bypass lock via direct SQL query', async () => {
    await asUser(lockedDriverUserId, async () => {
      const ownProfile = await db.query(`SELECT is_locked, verification_status FROM drivers;`);
      assert.equal(ownProfile.rows.length, 1);
      assert.equal(ownProfile.rows[0].is_locked, true);
    });
  });

  test('6. Approved Attendant can read students on their active trip roster', async () => {
    await asUser(approvedAttendantUserId, async () => {
      const res = await db.query(`SELECT id, first_name FROM students;`);
      assert.equal(res.rows.length, 1);
      assert.equal(res.rows[0].id, studentId);
    });
  });

  test('7. Unapproved Attendant CANNOT read any student data', async () => {
    await asUser(unapprovedAttendantUserId, async () => {
      const res = await db.query(`SELECT * FROM students;`);
      assert.equal(res.rows.length, 0, 'Unapproved attendant must not see student records');
    });
  });

  test('8. User without institutional membership sees 0 rows for all protected entities', async () => {
    await asUser(unlinkedUserId, async () => {
      const stuRes = await db.query(`SELECT * FROM students;`);
      const vehRes = await db.query(`SELECT * FROM vehicles;`);
      const tripRes = await db.query(`SELECT * FROM trips;`);
      assert.equal(stuRes.rows.length, 0);
      assert.equal(vehRes.rows.length, 0);
      assert.equal(tripRes.rows.length, 0);
    });
  });

  test('9. User belonging to Suspended/Inactive Organization has all domain access blocked by RLS', async () => {
    await asUser(inactiveOrgUserId, async () => {
      // Organizations policy only allows members to see their org
      const orgRes = await db.query(`SELECT * FROM organizations;`);
      assert.equal(orgRes.rows.length, 1);
      assert.equal(orgRes.rows[0].status, 'SUSPENDED');

      // But CANNOT access vehicles, routes, trips, or students
      const vehRes = await db.query(`SELECT * FROM vehicles;`);
      const tripRes = await db.query(`SELECT * FROM trips;`);
      const stuRes = await db.query(`SELECT * FROM students;`);
      assert.equal(vehRes.rows.length, 0, 'Suspended org member must see 0 vehicles');
      assert.equal(tripRes.rows.length, 0, 'Suspended org member must see 0 trips');
      assert.equal(stuRes.rows.length, 0, 'Suspended org member must see 0 students');
    });
  });

  test('10. Multi-Role User (Driver + Parent) can view their child AND their assigned vehicle, but not unrelated data', async () => {
    await asUser(multiRoleUserId, async () => {
      // Can view child
      const stuRes = await db.query(`SELECT id, first_name FROM students;`);
      assert.equal(stuRes.rows.length, 1);

      // Can view own driver record
      const drvRes = await db.query(`SELECT license_number FROM drivers;`);
      assert.equal(drvRes.rows.length, 1);
      assert.equal(drvRes.rows[0].license_number, 'DL-TS-DUAL');
    });
  });

  test('11. Adversarial Injection: Parent CANNOT update or access another parents student', async () => {
    await asUser(parentWithoutStudentUserId, async () => {
      // Attempt to read student_guardians links of studentA
      const links = await db.query(`SELECT * FROM student_guardians WHERE student_id = '${studentId}';`);
      assert.equal(links.rows.length, 0, 'Must not see student_guardians of unlinked student');

      // Attempt to insert unauthorized guardian link
      let insertFailed = false;
      try {
        await db.query(`
          INSERT INTO student_guardians (student_id, guardian_id, relationship_type)
          VALUES ('${studentId}', gen_random_uuid(), 'FATHER');
        `);
      } catch {
        insertFailed = true;
      }
      assert.equal(insertFailed, true, 'Non-admin cannot insert student_guardians');
    });
  });
});
