import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from './db-test-helper.mjs';

describe('Supabase Auth & Session Synchronization Suite', () => {
  let db;

  before(async () => {
    db = await createTestDatabase();

    // Create a mock auth.users table in the auth schema to simulate Supabase Auth
    await db.exec(`
      CREATE TABLE IF NOT EXISTS auth.users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        phone VARCHAR(20),
        phone_confirmed_at TIMESTAMPTZ,
        raw_user_meta_data JSONB,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
      CREATE TRIGGER on_auth_user_created
      AFTER INSERT OR UPDATE OF phone, phone_confirmed_at ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
    `);
  });

  test('1. Auth User Creation: Automatically provisions public.profiles row', async () => {
    const userId = '11111111-2222-3333-4444-555555555555';
    await db.query(`
      INSERT INTO auth.users (id, phone, phone_confirmed_at, raw_user_meta_data)
      VALUES (
        '${userId}',
        '+919876543210',
        CURRENT_TIMESTAMP,
        '{"full_name": "Ramesh Patel", "phone_number": "+919876543210"}'::jsonb
      );
    `);

    // Verify row in public.profiles exists
    const profileRes = await db.query(`SELECT * FROM public.profiles WHERE id = '${userId}';`);
    assert.equal(profileRes.rows.length, 1, 'Profile row should be automatically created');
    assert.equal(profileRes.rows[0].phone_number, '+919876543210');
    assert.equal(profileRes.rows[0].full_name, 'Ramesh Patel');
    assert.equal(profileRes.rows[0].is_phone_verified, true);
    assert.equal(profileRes.rows[0].is_active, true);
  });

  test('2. Role Verification Function: auth.has_role() resolves active roles correctly', async () => {
    const userId = '11111111-2222-3333-4444-555555555555';

    // Create organization
    const orgRes = await db.query(`
      INSERT INTO public.organizations (name, slug, status)
      VALUES ('Heritage Academy', 'heritage-acad', 'ACTIVE')
      RETURNING id;
    `);
    const orgId = orgRes.rows[0].id;

    // Assign DISPATCHER role
    await db.query(`
      INSERT INTO public.user_roles (profile_id, organization_id, role)
      VALUES ('${userId}', '${orgId}', 'DISPATCHER');
    `);

    // Test auth.has_role()
    const checkRoleYes = await db.query(`SELECT auth.has_role('DISPATCHER', '${userId}') as has_it;`);
    const checkRoleNo = await db.query(`SELECT auth.has_role('SUPER_ADMIN', '${userId}') as has_it;`);

    assert.equal(checkRoleYes.rows[0].has_it, true, 'User should have DISPATCHER role');
    assert.equal(checkRoleNo.rows[0].has_it, false, 'User should NOT have SUPER_ADMIN role');
  });

  test('3. Stale Session Safety: Suspended organization immediately revokes role authority', async () => {
    const userId = '11111111-2222-3333-4444-555555555555';

    // Suspend the organization
    await db.query(`UPDATE public.organizations SET status = 'SUSPENDED' WHERE slug = 'heritage-acad';`);

    // Verify auth.has_role() now returns FALSE even though role row still exists
    const checkRevoked = await db.query(`SELECT auth.has_role('DISPATCHER', '${userId}') as has_it;`);
    assert.equal(checkRevoked.rows[0].has_it, false, 'Role authority must be revoked when organization is suspended');

    // Reactivate organization
    await db.query(`UPDATE public.organizations SET status = 'ACTIVE' WHERE slug = 'heritage-acad';`);
    const checkRestored = await db.query(`SELECT auth.has_role('DISPATCHER', '${userId}') as has_it;`);
    assert.equal(checkRestored.rows[0].has_it, true, 'Role authority should be restored upon reactivation');
  });

  test('4. School Admin Scoping: auth.can_admin_school() verifies school-level authority', async () => {
    const userId = '11111111-2222-3333-4444-555555555555';
    const org = await db.query(`SELECT id FROM public.organizations WHERE slug = 'heritage-acad';`);
    const orgId = org.rows[0].id;

    // Create School 1 and School 2
    const s1 = await db.query(`
      INSERT INTO public.schools (organization_id, name, code, latitude, longitude, contact_phone)
      VALUES ('${orgId}', 'Heritage Branch 1', 'HER-01', 17.4, 78.4, '+919811111111') RETURNING id;
    `);
    const s2 = await db.query(`
      INSERT INTO public.schools (organization_id, name, code, latitude, longitude, contact_phone)
      VALUES ('${orgId}', 'Heritage Branch 2', 'HER-02', 17.5, 78.5, '+919822222222') RETURNING id;
    `);

    // Assign user as SCHOOL_ADMIN for School 1 only
    await db.query(`
      INSERT INTO public.user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${userId}', '${orgId}', '${s1.rows[0].id}', 'SCHOOL_ADMIN');
    `);

    const canAdmin1 = await db.query(`SELECT auth.can_admin_school('${s1.rows[0].id}', '${userId}') as can_admin;`);
    const canAdmin2 = await db.query(`SELECT auth.can_admin_school('${s2.rows[0].id}', '${userId}') as can_admin;`);

    assert.equal(canAdmin1.rows[0].can_admin, true, 'User should be authorized for School 1');
    assert.equal(canAdmin2.rows[0].can_admin, false, 'User must NOT be authorized for School 2');
  });
});
