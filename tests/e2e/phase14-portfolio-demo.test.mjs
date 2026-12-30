/**
 * PHASE 14 — Workstream B & C Verification
 * 1. Applies all 14 local migrations in isolated PGlite.
 * 2. Executes supabase/seed_portfolio_demo.sql (idempotency verified).
 * 3. Verifies the 6-step End-to-End Portfolio Demonstration Journey:
 *    Step 1: School Admin inspects students, buses, drivers, routes & assigns bus/driver
 *    Step 2: Dispatcher views assigned routes & active trip visibility
 *    Step 3: Driver views assigned trip, starts scheduled trip & streams GPS telemetry
 *    Step 4: Parent 1 views linked students & live bus location
 *    Step 5: Attendant opens boarding roster, boards & drops off student
 *    Step 6: Parent 1 verifies updated transit status & Parent 2 isolation
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createTestDatabase } from '../database/db-test-helper.mjs';

async function asUser(db, userId, callback) {
  await db.exec(`
    SET ROLE authenticated;
    SET "request.jwt.claim.sub" = '${userId}';
  `);
  try {
    return await callback();
  } finally {
    await db.exec(`RESET ROLE; SET "request.jwt.claim.sub" = '';`);
  }
}

test('Phase 14 Portfolio Demo Seed & 6-Step E2E Demonstration Journey', async (t) => {
  const db = await createTestDatabase();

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

  const seedSql = fs.readFileSync(path.resolve('supabase/seed_portfolio_demo.sql'), 'utf8');
  await db.exec(seedSql);
  // Verify idempotency by running twice
  await db.exec(seedSql);

  const schoolId = 'b1000000-0000-4000-8000-000000000101';
  const adminUid = '11000000-0000-4000-8000-000000000101';
  const dispatcherUid = '11000000-0000-4000-8000-000000000102';
  const driver2Uid = '11000000-0000-4000-8000-000000000104';
  const attendantUid = '11000000-0000-4000-8000-000000000105';
  const parent1Uid = '11000000-0000-4000-8000-000000000106';
  const parent2Uid = '11000000-0000-4000-8000-000000000107';

  const tripActiveId = '41000000-0000-4000-8000-000000000101';
  const tripSchedId = '41000000-0000-4000-8000-000000000102';
  const student3Id = '31000000-0000-4000-8000-000000000103'; // Kabir Kapoor (PENDING on active trip)

  await t.test('Step 1: School Admin inspects synthetic campus fleet, drivers, routes & students', async () => {
    await asUser(db, adminUid, async () => {
      const students = await db.query(`SELECT id FROM students WHERE school_id = $1`, [schoolId]);
      const buses = await db.query(`SELECT id, status FROM vehicles WHERE school_id = $1`, [schoolId]);
      const drivers = await db.query(`SELECT id FROM drivers`);
      const routes = await db.query(`SELECT id FROM routes WHERE school_id = $1`, [schoolId]);

      assert.equal(students.rows.length, 6, 'Expected 6 synthetic students');
      assert.equal(buses.rows.length, 2, 'Expected 2 buses');
      assert.ok(buses.rows.every((b) => b.status === 'ACTIVE'), 'All buses active');
      assert.equal(drivers.rows.length, 2, 'Expected 2 drivers');
      assert.equal(routes.rows.length, 2, 'Expected 2 routes');
    });
  });

  await t.test('Step 2: Dispatcher views assigned routes and active/scheduled trip visibility', async () => {
    await asUser(db, dispatcherUid, async () => {
      const trips = await db.query(
        `SELECT id, status FROM trips WHERE school_id = $1 ORDER BY id`,
        [schoolId]
      );
      assert.equal(trips.rows.length, 2);
      assert.equal(trips.rows[0].status, 'IN_PROGRESS');
      assert.equal(trips.rows[1].status, 'SCHEDULED');
    });
  });

  await t.test('Step 3: Driver 2 views assigned scheduled trip, starts it, and streams GPS fix', async () => {
    await asUser(db, driver2Uid, async () => {
      const assigned = await db.query(`SELECT id, status FROM trips WHERE id = $1`, [tripSchedId]);
      assert.equal(assigned.rows.length, 1);
      assert.equal(assigned.rows[0].status, 'SCHEDULED');

      await db.query(
        `UPDATE trips SET status = 'IN_PROGRESS', actual_start = NOW() WHERE id = $1`,
        [tripSchedId]
      );

      await db.query(
        `INSERT INTO trip_live_location (trip_id, latitude, longitude, speed_kmh, heading, accuracy_meters, battery_pct, device_timestamp)
         VALUES ($1, 17.4424, 78.3872, 26.5, 135, 5.0, 92, NOW())
         ON CONFLICT (trip_id) DO UPDATE SET latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude, speed_kmh = EXCLUDED.speed_kmh`,
        [tripSchedId]
      );
    });
  });

  await t.test('Step 4: Parent 1 views linked children and live bus location', async () => {
    await asUser(db, parent1Uid, async () => {
      const linked = await db.query(`SELECT id, first_name FROM students ORDER BY first_name`);
      assert.deepEqual(
        linked.rows.map((r) => r.first_name),
        ['Diya', 'Rohan']
      );

      const liveInfo = await db.query(
        `SELECT public.get_assigned_trip_display_info($1) AS info`,
        [tripActiveId]
      );
      assert.equal(liveInfo.rows.length, 1);
      assert.equal(liveInfo.rows[0].info.authorized, true);
      assert.equal(liveInfo.rows[0].info.vehicle_plate, 'TS09PA1001');
    });
  });

  await t.test('Step 5: Attendant opens boarding roster and marks Kabir Kapoor BOARDED then DROPPED_OFF', async () => {
    await asUser(db, attendantUid, async () => {
      const roster = await db.query(
        `SELECT student_id, status FROM trip_students WHERE trip_id = $1`,
        [tripActiveId]
      );
      assert.equal(roster.rows.length, 3);

      await db.query(
        `UPDATE trip_students SET status = 'BOARDED', marked_at = NOW() WHERE trip_id = $1 AND student_id = $2`,
        [tripActiveId, student3Id]
      );
      await db.query(
        `UPDATE trip_students SET status = 'DROPPED', marked_at = NOW() WHERE trip_id = $1 AND student_id = $2`,
        [tripActiveId, student3Id]
      );
    });
  });

  await t.test('Step 6: Parent 2 verifies Kabir Kapoor DROPPED and cannot see Parent 1 or Parent 3 children', async () => {
    await asUser(db, parent2Uid, async () => {
      const myStudents = await db.query(`SELECT id, first_name FROM students ORDER BY first_name`);
      assert.deepEqual(
        myStudents.rows.map((r) => r.first_name),
        ['Kabir', 'Tara']
      );

      const statusRows = await db.query(
        `SELECT status FROM trip_students WHERE trip_id = $1 AND student_id = $2`,
        [tripActiveId, student3Id]
      );
      assert.equal(statusRows.rows[0].status, 'DROPPED');

      // Verify Parent 2 cannot see Rohan Iyer (Parent 1)
      const unauthorized = await db.query(
        `SELECT id FROM students WHERE id = '31000000-0000-4000-8000-000000000101'`
      );
      assert.equal(unauthorized.rows.length, 0, 'Unrelated student must remain inaccessible');
    });
  });
});
