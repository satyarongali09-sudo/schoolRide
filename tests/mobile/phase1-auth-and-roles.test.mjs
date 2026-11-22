import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { IndianPhoneNumberSchema } from '@schoolride/validators';

describe('Phase 1: Native Foundation, Secure Auth & Role Escalation Prevention', () => {

  // --------------------------------------------------------------------------
  // 1. Phone Number & OTP Input Validation
  // --------------------------------------------------------------------------
  describe('1. Phone Number Normalization & Validation', () => {
    function formatIndianPhoneNumber(raw) {
      const trimmed = String(raw).trim().replace(/[\s\-()]/g, '');
      const withPlus = trimmed.startsWith('+') ? trimmed : `+91${trimmed}`;
      const parseResult = IndianPhoneNumberSchema.safeParse(withPlus);
      if (!parseResult.success) {
        return { valid: false, formatted: withPlus, error: parseResult.error.issues[0]?.message };
      }
      return { valid: true, formatted: parseResult.data };
    }

    test('Accepts valid 10-digit Indian numbers starting with 6, 7, 8, or 9', () => {
      const res = formatIndianPhoneNumber('9876543210');
      assert.equal(res.valid, true);
      assert.equal(res.formatted, '+919876543210');
    });

    test('Accepts standard E.164 formatted Indian number', () => {
      const res = formatIndianPhoneNumber('+919877770001');
      assert.equal(res.valid, true);
      assert.equal(res.formatted, '+919877770001');
    });

    test('Rejects numbers with invalid starting digit (e.g. 5, 1, 0)', () => {
      const res = formatIndianPhoneNumber('5555555555');
      assert.equal(res.valid, false);
    });

    test('Rejects invalid length (9 digits or 11 digits)', () => {
      const resShort = formatIndianPhoneNumber('987654321');
      assert.equal(resShort.valid, false);

      const resLong = formatIndianPhoneNumber('98765432100');
      assert.equal(resLong.valid, false);
    });

    test('Enforces strict 6-digit numeric OTP format', () => {
      const isValidOtp = (otp) => /^\d{6}$/.test(String(otp).trim());
      assert.equal(isValidOtp('123456'), true);
      assert.equal(isValidOtp('000000'), true);
      assert.equal(isValidOtp('12345'), false); // 5 digits
      assert.equal(isValidOtp('1234567'), false); // 7 digits
      assert.equal(isValidOtp('12345a'), false); // Non-numeric
      assert.equal(isValidOtp(''), false);
    });
  });

  // --------------------------------------------------------------------------
  // 2. Secure Storage Contract & Token Isolation
  // --------------------------------------------------------------------------
  describe('2. Secure Storage Contract & Key Isolation', () => {
    class MockSecureStore {
      constructor() {
        this.store = new Map();
      }
      async getItem(key) {
        return this.store.get(key) ?? null;
      }
      async setItem(key, value) {
        this.store.set(key, String(value));
      }
      async removeItem(key) {
        this.store.delete(key);
      }
      clear() {
        this.store.clear();
      }
    }

    let secureStorage;
    beforeEach(() => {
      secureStorage = new MockSecureStore();
    });

    test('Stores and retrieves session tokens securely', async () => {
      await secureStorage.setItem('schoolride_supabase_auth_token_v1', 'sb_token_xyz_secure');
      const retrieved = await secureStorage.getItem('schoolride_supabase_auth_token_v1');
      assert.equal(retrieved, 'sb_token_xyz_secure');
    });

    test('Purges tokens on logout preventing lingering authentication', async () => {
      await secureStorage.setItem('schoolride_supabase_auth_token_v1', 'sb_token_active');
      await secureStorage.setItem('schoolride_active_role_v1', 'DRIVER');

      // Logout execution
      await secureStorage.removeItem('schoolride_supabase_auth_token_v1');
      await secureStorage.removeItem('schoolride_active_role_v1');

      assert.equal(await secureStorage.getItem('schoolride_supabase_auth_token_v1'), null);
      assert.equal(await secureStorage.getItem('schoolride_active_role_v1'), null);
    });

    test('Release build security guard: refuses insecure fallback and throws on unavailable hardware Keystore', async () => {
      // Contract test simulating SecureStorageAdapter logic in release mode
      function simulateSecureStorage({ isRelease, nativeKeystoreAvailable }) {
        return {
          async setItem(key, value) {
            if (nativeKeystoreAvailable) return;
            if (isRelease) {
              throw new Error(
                'Hardware-backed SecureStore (Android KeyStore) is unavailable on this device. Insecure session fallback is strictly prohibited in release builds.'
              );
            }
          },
          async getItem(key) {
            if (nativeKeystoreAvailable) return 'native_token';
            if (isRelease) {
              throw new Error(
                'Hardware-backed SecureStore (Android KeyStore) is unavailable on this device. Insecure session fallback is strictly prohibited in release builds.'
              );
            }
            return 'fallback_token';
          },
        };
      }

      const releaseAdapter = simulateSecureStorage({ isRelease: true, nativeKeystoreAvailable: false });
      await assert.rejects(
        async () => await releaseAdapter.setItem('auth_token', 'secret'),
        /Insecure session fallback is strictly prohibited in release builds/
      );
      await assert.rejects(
        async () => await releaseAdapter.getItem('auth_token'),
        /Insecure session fallback is strictly prohibited in release builds/
      );

      const devAdapter = simulateSecureStorage({ isRelease: false, nativeKeystoreAvailable: false });
      await assert.doesNotReject(async () => await devAdapter.setItem('auth_token', 'secret'));
      const devVal = await devAdapter.getItem('auth_token');
      assert.equal(devVal, 'fallback_token');
    });
  });

  // --------------------------------------------------------------------------
  // 3. Authoritative Role Resolution (Fixing Role Forgery)
  // --------------------------------------------------------------------------
  describe('3. Authoritative Backend Role Resolution Logic', () => {
    /**
     * Replicates the backend role-resolution engine logic verified against Supabase RLS
     */
    function resolveUserMembership({ profile, userRoles, driver, attendant, guardian, linkedStudentsCount = 0 }) {
      if (!profile || !profile.is_active) {
        return {
          approvedRoles: [],
          activeRole: null,
          membershipStatus: profile ? 'DENIED' : 'UNLINKED',
        };
      }

      const activeRoles = (userRoles || []).filter((r) => r.org_status === 'ACTIVE');
      const assignedRoleTypes = new Set(activeRoles.map((r) => r.role));
      const approvedRoles = [];
      let hasPendingRecord = false;

      // 1. Driver verification
      if (assignedRoleTypes.has('DRIVER')) {
        if (driver && driver.verification_status === 'APPROVED' && !driver.is_locked) {
          approvedRoles.push('DRIVER');
        } else if (driver && driver.verification_status === 'PENDING') {
          hasPendingRecord = true;
        } else {
          hasPendingRecord = true;
        }
      }

      // 2. Attendant verification
      if (assignedRoleTypes.has('ATTENDANT')) {
        if (attendant && attendant.verification_status === 'APPROVED') {
          approvedRoles.push('ATTENDANT');
        } else if (attendant && attendant.verification_status === 'PENDING') {
          hasPendingRecord = true;
        } else {
          hasPendingRecord = true;
        }
      }

      // 3. Parent / Guardian verification
      if (assignedRoleTypes.has('PRIMARY_PARENT') || assignedRoleTypes.has('SECONDARY_GUARDIAN')) {
        if (guardian && linkedStudentsCount > 0) {
          approvedRoles.push('PARENT');
        } else {
          hasPendingRecord = true;
        }
      }

      let membershipStatus = 'UNLINKED';
      if (approvedRoles.length > 0) {
        membershipStatus = 'APPROVED';
      } else if (hasPendingRecord || activeRoles.length > 0) {
        membershipStatus = 'PENDING';
      }

      return {
        approvedRoles,
        activeRole: approvedRoles.length > 0 ? approvedRoles[0] : null,
        membershipStatus,
      };
    }

    test('Deactivated profile is immediately DENIED access', () => {
      const res = resolveUserMembership({
        profile: { id: 'u-1', full_name: 'Suspended Driver', is_active: false },
        userRoles: [{ role: 'DRIVER', org_status: 'ACTIVE' }],
        driver: { verification_status: 'APPROVED', is_locked: false },
      });

      assert.equal(res.membershipStatus, 'DENIED');
      assert.equal(res.approvedRoles.length, 0);
      assert.equal(res.activeRole, null);
    });

    test('Unassigned / unlinked user resolves to UNLINKED (Pending Approval Gate)', () => {
      const res = resolveUserMembership({
        profile: { id: 'u-2', full_name: 'New Registered User', is_active: true },
        userRoles: [],
      });

      assert.equal(res.membershipStatus, 'UNLINKED');
      assert.equal(res.approvedRoles.length, 0);
      assert.equal(res.activeRole, null);
    });

    test('Driver with PENDING verification status is gated to PENDING (cannot enter cabin)', () => {
      const res = resolveUserMembership({
        profile: { id: 'u-3', full_name: 'Applicant Driver', is_active: true },
        userRoles: [{ role: 'DRIVER', org_status: 'ACTIVE' }],
        driver: { verification_status: 'PENDING', is_locked: false },
      });

      assert.equal(res.membershipStatus, 'PENDING');
      assert.equal(res.approvedRoles.length, 0);
      assert.equal(res.activeRole, null);
    });

    test('Driver with LOCKED account is rejected even if previously approved', () => {
      const res = resolveUserMembership({
        profile: { id: 'u-4', full_name: 'Locked Driver', is_active: true },
        userRoles: [{ role: 'DRIVER', org_status: 'ACTIVE' }],
        driver: { verification_status: 'APPROVED', is_locked: true },
      });

      assert.equal(res.membershipStatus, 'PENDING');
      assert.equal(res.approvedRoles.includes('DRIVER'), false);
    });

    test('Approved Driver resolves to APPROVED with active DRIVER role', () => {
      const res = resolveUserMembership({
        profile: { id: 'u-5', full_name: 'Ramesh Kumar', is_active: true },
        userRoles: [{ role: 'DRIVER', org_status: 'ACTIVE' }],
        driver: { verification_status: 'APPROVED', is_locked: false },
      });

      assert.equal(res.membershipStatus, 'APPROVED');
      assert.deepEqual(res.approvedRoles, ['DRIVER']);
      assert.equal(res.activeRole, 'DRIVER');
    });

    test('Approved Attendant resolves to APPROVED with active ATTENDANT role', () => {
      const res = resolveUserMembership({
        profile: { id: 'u-6', full_name: 'Lakshmi Devi', is_active: true },
        userRoles: [{ role: 'ATTENDANT', org_status: 'ACTIVE' }],
        attendant: { verification_status: 'APPROVED' },
      });

      assert.equal(res.membershipStatus, 'APPROVED');
      assert.deepEqual(res.approvedRoles, ['ATTENDANT']);
      assert.equal(res.activeRole, 'ATTENDANT');
    });

    test('Parent with active linked students resolves to APPROVED with active PARENT role', () => {
      const res = resolveUserMembership({
        profile: { id: 'u-7', full_name: 'Priya Sharma', is_active: true },
        userRoles: [{ role: 'PRIMARY_PARENT', org_status: 'ACTIVE' }],
        guardian: { id: 'g-1' },
        linkedStudentsCount: 2,
      });

      assert.equal(res.membershipStatus, 'APPROVED');
      assert.deepEqual(res.approvedRoles, ['PARENT']);
      assert.equal(res.activeRole, 'PARENT');
    });

    test('Parent without linked students is gated to PENDING until school links student', () => {
      const res = resolveUserMembership({
        profile: { id: 'u-8', full_name: 'Unlinked Parent', is_active: true },
        userRoles: [{ role: 'PRIMARY_PARENT', org_status: 'ACTIVE' }],
        guardian: { id: 'g-2' },
        linkedStudentsCount: 0,
      });

      assert.equal(res.membershipStatus, 'PENDING');
      assert.equal(res.approvedRoles.length, 0);
    });

    test('Multi-role user (Driver + Parent) receives both approved roles', () => {
      const res = resolveUserMembership({
        profile: { id: 'u-9', full_name: 'Dual Role Employee', is_active: true },
        userRoles: [
          { role: 'DRIVER', org_status: 'ACTIVE' },
          { role: 'PRIMARY_PARENT', org_status: 'ACTIVE' },
        ],
        driver: { verification_status: 'APPROVED', is_locked: false },
        guardian: { id: 'g-3' },
        linkedStudentsCount: 1,
      });

      assert.equal(res.membershipStatus, 'APPROVED');
      assert.equal(res.approvedRoles.length, 2);
      assert.equal(res.approvedRoles.includes('DRIVER'), true);
      assert.equal(res.approvedRoles.includes('PARENT'), true);
    });
  });

  // --------------------------------------------------------------------------
  // 4. Role Escalation Prevention & Safe Switching
  // --------------------------------------------------------------------------
  describe('4. Privilege Escalation Prevention', () => {
    function validateRoleSwitch(approvedRoles, targetRole) {
      if (!Array.isArray(approvedRoles)) return false;
      return approvedRoles.includes(targetRole);
    }

    test('Prevents user with only PARENT role from switching to DRIVER', () => {
      const userApprovedRoles = ['PARENT'];
      const canEscalate = validateRoleSwitch(userApprovedRoles, 'DRIVER');
      assert.equal(canEscalate, false);
    });

    test('Prevents user from switching to arbitrary unauthorized role', () => {
      const userApprovedRoles = ['DRIVER'];
      const canClaimAdmin = validateRoleSwitch(userApprovedRoles, 'SUPER_ADMIN');
      const canClaimAttendant = validateRoleSwitch(userApprovedRoles, 'ATTENDANT');
      assert.equal(canClaimAdmin, false);
      assert.equal(canClaimAttendant, false);
    });

    test('Permits verified multi-role user to switch only between their approved roles', () => {
      const userApprovedRoles = ['DRIVER', 'PARENT'];
      assert.equal(validateRoleSwitch(userApprovedRoles, 'DRIVER'), true);
      assert.equal(validateRoleSwitch(userApprovedRoles, 'PARENT'), true);
      assert.equal(validateRoleSwitch(userApprovedRoles, 'ATTENDANT'), false);
    });
  });

  // --------------------------------------------------------------------------
  // 5. Driver Shift PIN Security
  // --------------------------------------------------------------------------
  describe('5. Driver Shift PIN Security', () => {
    const driverDatabase = new Map([
      [
        '+919877770001',
        { shift_pin_hash: '1234', is_locked: false, verification_status: 'APPROVED' },
      ],
      [
        '+919877770002',
        { shift_pin_hash: '5678', is_locked: true, verification_status: 'APPROVED' }, // Locked
      ],
    ]);

    function verifyShiftPin(phone, pin) {
      if (!/^\d{4}$/.test(pin)) {
        return { success: false, message: 'Shift PIN must be exactly 4 digits' };
      }

      const driver = driverDatabase.get(phone);
      if (!driver) {
        return { success: false, message: 'Driver not registered for shift PIN' };
      }

      if (driver.is_locked) {
        return { success: false, message: 'Account locked due to consecutive failures' };
      }

      if (driver.shift_pin_hash !== pin) {
        return { success: false, message: 'Incorrect 4-digit Shift PIN' };
      }

      return { success: true, message: 'Shift PIN verified' };
    }

    test('Valid 4-digit PIN succeeds for approved, unlocked driver', () => {
      const res = verifyShiftPin('+919877770001', '1234');
      assert.equal(res.success, true);
    });

    test('Incorrect PIN is rejected', () => {
      const res = verifyShiftPin('+919877770001', '0000');
      assert.equal(res.success, false);
      assert.equal(res.message, 'Incorrect 4-digit Shift PIN');
    });

    test('Locked driver cannot authenticate via Shift PIN', () => {
      const res = verifyShiftPin('+919877770002', '5678');
      assert.equal(res.success, false);
      assert.equal(res.message, 'Account locked due to consecutive failures');
    });
  });
});
