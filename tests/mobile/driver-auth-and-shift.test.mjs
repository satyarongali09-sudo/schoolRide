import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { IndianPhoneNumberSchema } from '@schoolride/validators';

describe('Driver Mobile Authentication & Daily Shift PIN Suite', () => {
  // Mock Driver Auth State
  const configuredPins = new Map([
    ['+919877770001', '1234'],
    ['+919877770002', '5678'],
  ]);

  function requestOtp(phone) {
    const valid = IndianPhoneNumberSchema.safeParse(phone);
    if (!valid.success) {
      return { success: false, message: 'Invalid Indian mobile number' };
    }
    return { success: true, message: 'OTP sent' };
  }

  function verifyOtp(phone, otp, role = 'DRIVER') {
    if (otp !== '123456') {
      return { success: false, message: 'Invalid OTP' };
    }
    return {
      success: true,
      session: {
        driverId: role === 'DRIVER' ? 'drv-001' : 'att-002',
        name: role === 'DRIVER' ? 'Ramesh Kumar' : 'Lakshmi Devi',
        phone,
        role,
        isVerified: true,
        assignedVehicleNumber: 'TS09UA0001',
        assignedRouteName: 'Route 101 — Jubilee Hills Express',
      },
    };
  }

  function verifyShiftPin(phone, pin, role = 'DRIVER') {
    const validPhone = IndianPhoneNumberSchema.safeParse(phone);
    if (!validPhone.success) return { success: false, message: 'Invalid phone' };
    if (!/^\d{4}$/.test(pin)) return { success: false, message: 'PIN must be 4 digits' };

    const stored = configuredPins.get(phone);
    if (stored !== pin) {
      return { success: false, message: 'Incorrect Shift PIN' };
    }

    return {
      success: true,
      session: {
        driverId: role === 'DRIVER' ? 'drv-001' : 'att-002',
        name: role === 'DRIVER' ? 'Ramesh Kumar' : 'Lakshmi Devi',
        phone,
        role,
        isVerified: true,
        assignedVehicleNumber: 'TS09UA0001',
      },
    };
  }

  test('1. Phone Number Validation: Rejects invalid or non-E.164 phone numbers', () => {
    const resInvalid = requestOtp('9876543210'); // Missing +91
    assert.equal(resInvalid.success, false);

    const resValid = requestOtp('+919877770001');
    assert.equal(resValid.success, true);
  });

  test('2. OTP Verification: Provisions authenticated session with assigned vehicle and route', () => {
    const res = verifyOtp('+919877770001', '123456', 'DRIVER');
    assert.equal(res.success, true);
    assert.equal(res.session.role, 'DRIVER');
    assert.equal(res.session.assignedVehicleNumber, 'TS09UA0001');
    assert.equal(res.session.isVerified, true);
  });

  test('3. Shift PIN Unlock: Valid 4-digit PIN starts shift immediately without SMS OTP', () => {
    const res = verifyShiftPin('+919877770001', '1234', 'DRIVER');
    assert.equal(res.success, true);
    assert.equal(res.session.name, 'Ramesh Kumar');
  });

  test('4. Shift PIN Rejection: Incorrect PIN is rejected with error message', () => {
    const res = verifyShiftPin('+919877770001', '9999', 'DRIVER');
    assert.equal(res.success, false);
    assert.equal(res.message, 'Incorrect Shift PIN');
  });

  test('5. Non-Numeric / Length PIN Rejection: Rejects non-4-digit input', () => {
    const res = verifyShiftPin('+919877770001', '12', 'DRIVER');
    assert.equal(res.success, false);
    assert.equal(res.message, 'PIN must be 4 digits');
  });
});
