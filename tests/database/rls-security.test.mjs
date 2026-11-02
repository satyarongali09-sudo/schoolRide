import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from './db-test-helper.mjs';

describe('Multi-Tenant Row Level Security (RLS) Policy Suite', () => {
  let db;

  // Domain IDs
  let orgId;
  let schoolAId, schoolBId;
  let adminAProfileId, adminBProfileId;
  let parentAProfileId, parentBProfileId;
  let guardianAId, guardianBId;
  let studentAId, studentBId;
  let driverAProfileId, driverBProfileId;
  let driverAId, driverBId;
  let tripAId, tripBId;
  let routeAId, routeBId;
  let vehicleAId, vehicleBId;
  let emergencyContactPhone;

  before(async () => {
    db = await createTestDatabase();

    // 1. Setup Organization
    const orgRes = await db.query(`
      INSERT INTO organizations (name, slug) VALUES ('Apex Education Trust', 'apex-trust') RETURNING id;
    `);
    orgId = orgRes.rows[0].id;

    // 2. Setup School A and School B
    const sARes = await db.query(`
      INSERT INTO schools (organization_id, name, code, latitude, longitude, contact_phone)
      VALUES ('${orgId}', 'Apex Campus North', 'APEX-N', 17.44, 78.37, '+919811111111') RETURNING id;
    `);
    schoolAId = sARes.rows[0].id;

    const sBRes = await db.query(`
      INSERT INTO schools (organization_id, name, code, latitude, longitude, contact_phone)
      VALUES ('${orgId}', 'Apex Campus South', 'APEX-S', 17.34, 78.47, '+919822222222') RETURNING id;
    `);
    schoolBId = sBRes.rows[0].id;

    // 3. Setup Profiles & Roles for School Admin A and School Admin B
    const admARes = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name) VALUES (gen_random_uuid(), '+919833333333', 'Admin North') RETURNING id;
    `);
    adminAProfileId = admARes.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${adminAProfileId}', '${orgId}', '${schoolAId}', 'SCHOOL_ADMIN');
    `);

    const admBRes = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name) VALUES (gen_random_uuid(), '+919844444444', 'Admin South') RETURNING id;
    `);
    adminBProfileId = admBRes.rows[0].id;
    await db.query(`
      INSERT INTO user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${adminBProfileId}', '${orgId}', '${schoolBId}', 'SCHOOL_ADMIN');
    `);

    // 4. Setup Students in School A and School B
    const stuARes = await db.query(`
      INSERT INTO students (school_id, admission_number, first_name, last_name, grade, section)
      VALUES ('${schoolAId}', 'STU-A-001', 'Aarav', 'Sharma', '3', 'A') RETURNING id;
    `);
    studentAId = stuARes.rows[0].id;

    const stuBRes = await db.query(`
      INSERT INTO students (school_id, admission_number, first_name, last_name, grade, section)
      VALUES ('${schoolBId}', 'STU-B-001', 'Rohan', 'Verma', '5', 'B') RETURNING id;
    `);
    studentBId = stuBRes.rows[0].id;

    // 5. Setup Parents and Guardians for Student A and Student B
    const pARes = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name) VALUES (gen_random_uuid(), '+919855555555', 'Parent A') RETURNING id;
    `);
    parentAProfileId = pARes.rows[0].id;
    const gARes = await db.query(`INSERT INTO guardians (profile_id) VALUES ('${parentAProfileId}') RETURNING id;`);
    guardianAId = gARes.rows[0].id;
    await db.query(`
      INSERT INTO student_guardians (student_id, guardian_id, relationship_type, is_primary)
      VALUES ('${studentAId}', '${guardianAId}', 'FATHER', TRUE);
    `);

    const pBRes = await db.query(`
      INSERT INTO profiles (id, phone_number, full_name) VALUES (gen_random_uuid(), '+919866666666', 'Parent B') RETURNING id;
    `);
    parentBProfileId = pBRes.rows[0].id;
    const gBRes = await db.query(`INSERT INTO guardians (profile_id) VALUES ('${parentBProfileId}') RETURNING id;`);
    guardianBId = gBRes.rows[0].id;
    await db.query(`
      INSERT INTO student_guardians (student_id, guardian_id, relationship_type, is_primary)
      VALUES ('${studentBId}', '${guardianBId}', 'MOTHER', TRUE);
    `);

    // 6. Setup Emergency Contact for Student A (Strictly emergency phone, not a guardian account)
    emergencyContactPhone = '+919877778888';
    await db.query(`
      INSERT INTO student_emergency_contacts (student_id, contact_name, phone_number, relationship_description, priority_order)
      VALUES ('${studentAId}', 'Grandpa Sharma', '${emergencyContactPhone}', 'Grandparent', 1);
    `);

    // 7. Setup Drivers, Vehicles, Routes and Trips
    const vARes = await db.query(`INSERT INTO vehicles (organization_id, plate_number, passenger_capacity) VALUES ('${orgId}', 'TS09UA0001', 30) RETURNING id;`);
    vehicleAId = vARes.rows[0].id;
    const vBRes = await db.query(`INSERT INTO vehicles (organization_id, plate_number, passenger_capacity) VALUES ('${orgId}', 'TS09UA0002', 30) RETURNING id;`);
    vehicleBId = vBRes.rows[0].id;

    const drvAPrf = await db.query(`INSERT INTO profiles (id, phone_number, full_name) VALUES (gen_random_uuid(), '+919877770001', 'Driver A') RETURNING id;`);
    driverAProfileId = drvAPrf.rows[0].id;
    const drvARes = await db.query(`
      INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash)
      VALUES ('${driverAProfileId}', '${orgId}', 'DL-A-101', '2030-01-01', 'pin1') RETURNING id;
    `);
    driverAId = drvARes.rows[0].id;

    const drvBPrf = await db.query(`INSERT INTO profiles (id, phone_number, full_name) VALUES (gen_random_uuid(), '+919877770002', 'Driver B') RETURNING id;`);
    driverBProfileId = drvBPrf.rows[0].id;
    const drvBRes = await db.query(`
      INSERT INTO drivers (profile_id, organization_id, license_number, license_expiry, shift_pin_hash)
      VALUES ('${driverBProfileId}', '${orgId}', 'DL-B-102', '2030-01-01', 'pin2') RETURNING id;
    `);
    driverBId = drvBRes.rows[0].id;

    const rARes = await db.query(`INSERT INTO routes (school_id, name, estimated_duration_minutes) VALUES ('${schoolAId}', 'Route North 1', 40) RETURNING id;`);
    routeAId = rARes.rows[0].id;
    const rBRes = await db.query(`INSERT INTO routes (school_id, name, estimated_duration_minutes) VALUES ('${schoolBId}', 'Route South 1', 40) RETURNING id;`);
    routeBId = rBRes.rows[0].id;

    const tARes = await db.query(`
      INSERT INTO trips (school_id, route_id, vehicle_id, driver_id, trip_date, session_type, status, scheduled_start)
      VALUES ('${schoolAId}', '${routeAId}', '${vehicleAId}', '${driverAId}', '2026-11-03', 'MORNING', 'IN_PROGRESS', CURRENT_TIMESTAMP)
      RETURNING id;
    `);
    tripAId = tARes.rows[0].id;

    const tBRes = await db.query(`
      INSERT INTO trips (school_id, route_id, vehicle_id, driver_id, trip_date, session_type, status, scheduled_start)
      VALUES ('${schoolBId}', '${routeBId}', '${vehicleBId}', '${driverBId}', '2026-11-03', 'MORNING', 'IN_PROGRESS', CURRENT_TIMESTAMP)
      RETURNING id;
    `);
    tripBId = tBRes.rows[0].id;
  });

  test('1. School Isolation: School Admin A cannot view students from School B', async () => {
    // Act as School Admin A
    await db.exec(`
      SET ROLE authenticated;
      SET "request.jwt.claim.sub" = '${adminAProfileId}';
    `);

    const res = await db.query(`SELECT id, school_id, first_name FROM students;`);

    // Verify Admin A only sees Student A, never Student B
    const studentIds = res.rows.map((r) => r.id);
    assert.ok(studentIds.includes(studentAId), 'Admin A should see Student A');
    assert.ok(!studentIds.includes(studentBId), 'Admin A must NEVER see Student B');

    // Reset role to superuser for next tests
    await db.exec(`RESET ROLE;`);
  });

  test('2. Parent Privacy Shield: Parent A can only view their own linked child', async () => {
    // Act as Parent A
    await db.exec(`
      SET ROLE authenticated;
      SET "request.jwt.claim.sub" = '${parentAProfileId}';
    `);

    const res = await db.query(`SELECT id, first_name FROM students;`);

    assert.equal(res.rows.length, 1, 'Parent A should only see 1 student');
    assert.equal(res.rows[0].id, studentAId, 'Parent A can only see Student A');

    await db.exec(`RESET ROLE;`);
  });

  test('3. Driver Scoping: Driver A can only view assigned Trip A, not Trip B', async () => {
    // Act as Driver A
    await db.exec(`
      SET ROLE authenticated;
      SET "request.jwt.claim.sub" = '${driverAProfileId}';
    `);

    const res = await db.query(`SELECT id FROM trips;`);

    const tripIds = res.rows.map((r) => r.id);
    assert.ok(tripIds.includes(tripAId), 'Driver A should see Trip A');
    assert.ok(!tripIds.includes(tripBId), 'Driver A must NEVER see Trip B');

    await db.exec(`RESET ROLE;`);
  });

  test('4. Emergency Contact Lockdown: Cannot authorize pickup or gain guardian rights', async () => {
    // Emergency contact does not have a profile or guardian record.
    // Even if an unauthenticated or arbitrary user tries to act as an emergency contact,
    // they cannot insert an authorized pickup person for Student A.
    const fakeEmergencyProfileId = '00000000-0000-0000-0000-000000000099';

    await db.exec(`
      SET ROLE authenticated;
      SET "request.jwt.claim.sub" = '${fakeEmergencyProfileId}';
    `);

    // Attempt to insert authorized pickup person as non-guardian
    await assert.rejects(
      async () => {
        await db.query(`
          INSERT INTO authorized_pickup_persons (
            student_id, full_name, phone_number, relationship_description, photograph_url, created_by_guardian_id
          ) VALUES (
            '${studentAId}', 'Stranger Danger', '+919999988888', 'Neighbor', 'https://photo.url', '${guardianAId}'
          );
        `);
      },
      /new row violates row-level security policy/,
      'RLS must block unauthorized persons from registering pickup authorization'
    );

    await db.exec(`RESET ROLE;`);
  });

  test('5. Account Deactivation: Setting is_active = FALSE immediately revokes access', async () => {
    // First verify Parent B can see Student B
    await db.exec(`
      SET ROLE authenticated;
      SET "request.jwt.claim.sub" = '${parentBProfileId}';
    `);

    const beforeRes = await db.query(`SELECT id FROM students;`);
    assert.equal(beforeRes.rows.length, 1, 'Active Parent B should see Student B');

    // Deactivate Parent B account (as admin)
    await db.exec(`RESET ROLE;`);
    await db.query(`UPDATE profiles SET is_active = FALSE WHERE id = '${parentBProfileId}';`);

    // Act again as Parent B
    await db.exec(`
      SET ROLE authenticated;
      SET "request.jwt.claim.sub" = '${parentBProfileId}';
    `);

    const afterRes = await db.query(`SELECT id FROM students;`);
    assert.equal(afterRes.rows.length, 0, 'Deactivated Parent B should see ZERO students immediately');

    await db.exec(`RESET ROLE;`);
  });

  test('6. Fleet Isolation: School Admin A cannot view vehicle assigned to School B', async () => {
    // Assign vehicle A to School A, vehicle B to School B
    await db.query(`UPDATE vehicles SET school_id = '${schoolAId}' WHERE id = '${vehicleAId}';`);
    await db.query(`UPDATE vehicles SET school_id = '${schoolBId}' WHERE id = '${vehicleBId}';`);

    await db.exec(`
      SET ROLE authenticated;
      SET "request.jwt.claim.sub" = '${adminAProfileId}';
    `);

    const res = await db.query(`SELECT id FROM vehicles;`);
    assert.equal(res.rows.length, 1, 'Admin A must only see vehicles assigned to School A or shared pool');
    assert.equal(res.rows[0].id, vehicleAId);

    // Attempting to update Vehicle B directly should affect 0 rows under RLS
    const updateRes = await db.query(`UPDATE vehicles SET passenger_capacity = 50 WHERE id = '${vehicleBId}';`);
    assert.equal(updateRes.affectedRows, 0, 'Admin A cannot mutate School B vehicle');

    await db.exec(`RESET ROLE;`);
  });
});
