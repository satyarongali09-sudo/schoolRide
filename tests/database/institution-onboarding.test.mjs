import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase, setAuthenticatedUser } from './db-test-helper.mjs';

describe('Institution Onboarding, College Domain & Registration RLS Suite', () => {
  let db;

  const collegeAdminId = '99999999-1111-2222-3333-444444444444';
  const superAdminId = '88888888-1111-2222-3333-444444444444';
  const outsiderId = '77777777-1111-2222-3333-444444444444';

  const orgId = '55555555-1111-2222-3333-444444444444';
  const schoolId = '66666666-1111-2222-3333-444444444444';

  before(async () => {
    db = await createTestDatabase();

    // 1. Seed Super Admin
    await db.exec(`
      INSERT INTO public.profiles (id, phone_number, full_name, email, is_phone_verified, is_active)
      VALUES 
        ('${superAdminId}', '+919999990001', 'Platform Super Admin', 'superadmin@schoolride.in', true, true),
        ('${collegeAdminId}', '+919999990002', 'Prof. K. Sharma', 'principal@cbit.ac.in', true, true),
        ('${outsiderId}', '+919999990003', 'Unauthorized User', 'outsider@example.com', true, true);

      INSERT INTO public.organizations (id, name, slug, org_type, status)
      VALUES 
        ('11111111-0000-0000-0000-000000000000', 'Platform HQ', 'platform-hq', 'OPERATOR', 'ACTIVE');

      INSERT INTO public.user_roles (profile_id, organization_id, role)
      VALUES 
        ('${superAdminId}', '11111111-0000-0000-0000-000000000000', 'SUPER_ADMIN');
    `);
  });

  test('1. Onboarding Registration: Organization initialized in PENDING_APPROVAL status', async () => {
    // Insert new college organization pending approval
    await db.exec(`
      INSERT INTO public.organizations (id, name, slug, org_type, status)
      VALUES ('${orgId}', 'Chaitanya Bharathi Institute of Technology', 'cbit-hyderabad', 'COLLEGE', 'PENDING_APPROVAL');

      INSERT INTO public.schools (id, organization_id, name, code, latitude, longitude, contact_phone, address)
      VALUES ('${schoolId}', '${orgId}', 'CBIT Main Campus', 'CBIT-MAIN', 17.3916, 78.3197, '+919876500001', 'Gandipet, Hyderabad');

      INSERT INTO public.user_roles (profile_id, organization_id, school_id, role)
      VALUES ('${collegeAdminId}', '${orgId}', '${schoolId}', 'COLLEGE_ADMIN');

      INSERT INTO public.institution_registrations (
        organization_id, school_id, institution_type, institution_name, official_email,
        contact_phone, admin_name, admin_designation, address, city, state, pincode,
        approx_students, approx_vehicles, status
      ) VALUES (
        '${orgId}', '${schoolId}', 'COLLEGE', 'Chaitanya Bharathi Institute of Technology',
        'principal@cbit.ac.in', '+919876500002', 'Prof. K. Sharma', 'Principal',
        'Gandipet', 'Hyderabad', 'Telangana', '500075', 4500, 32, 'PENDING_APPROVAL'
      );
    `);

    const reg = await db.query(`SELECT * FROM public.institution_registrations WHERE organization_id = '${orgId}';`);
    assert.equal(reg.rows.length, 1);
    assert.equal(reg.rows[0].institution_type, 'COLLEGE');
    assert.equal(reg.rows[0].status, 'PENDING_APPROVAL');
  });

  test('2. Access Lockout: PENDING_APPROVAL organization blocks administrative authority', async () => {
    // Even though user is assigned COLLEGE_ADMIN, status is PENDING_APPROVAL
    const hasRole = await db.query(`SELECT auth.has_role('COLLEGE_ADMIN'::public.role_type, '${collegeAdminId}') as allowed;`);
    assert.equal(hasRole.rows[0].allowed, false, 'Pending approval must block auth.has_role()');

    const canAdmin = await db.query(`SELECT auth.can_admin_school('${schoolId}', '${collegeAdminId}') as allowed;`);
    assert.equal(canAdmin.rows[0].allowed, false, 'Pending approval must block auth.can_admin_school()');
  });

  test('3. Approval Lift: Transitioning organization to ACTIVE unlocks management rights', async () => {
    // Super admin approves institution
    await db.exec(`
      UPDATE public.organizations SET status = 'ACTIVE' WHERE id = '${orgId}';
      UPDATE public.institution_registrations SET status = 'ACTIVE', reviewed_by = '${superAdminId}', reviewed_at = CURRENT_TIMESTAMP WHERE organization_id = '${orgId}';
    `);

    const hasRole = await db.query(`SELECT auth.has_role('COLLEGE_ADMIN'::public.role_type, '${collegeAdminId}') as allowed;`);
    assert.equal(hasRole.rows[0].allowed, true, 'Active organization grants auth.has_role()');

    const canAdmin = await db.query(`SELECT auth.can_admin_school('${schoolId}', '${collegeAdminId}') as allowed;`);
    assert.equal(canAdmin.rows[0].allowed, true, 'Active organization grants auth.can_admin_school()');
  });

  test('4. RLS Policy Guard: Outsider cannot view institution registration records', async () => {
    // Outsider tries to query institution_registrations
    await db.exec(`
      SET ROLE authenticated;
      SET "request.jwt.claim.sub" = '${outsiderId}';
    `);
    const outsiderRes = await db.query(`SELECT * FROM public.institution_registrations WHERE organization_id = '${orgId}';`);
    assert.equal(outsiderRes.rows.length, 0, 'Outsider must be blocked from reading registration metadata');

    // Institution Admin can view their own registration
    await db.exec(`SET "request.jwt.claim.sub" = '${collegeAdminId}';`);
    const adminRes = await db.query(`SELECT * FROM public.institution_registrations WHERE organization_id = '${orgId}';`);
    assert.equal(adminRes.rows.length, 1, 'College Admin must see their own institution registration');

    // Super Admin can view all registrations
    await db.exec(`SET "request.jwt.claim.sub" = '${superAdminId}';`);
    const superRes = await db.query(`SELECT * FROM public.institution_registrations WHERE organization_id = '${orgId}';`);
    assert.equal(superRes.rows.length, 1, 'Super Admin must see all registrations');

    // Reset role
    await db.exec(`RESET ROLE;`);
  });
});
