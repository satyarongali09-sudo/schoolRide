import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  IndianPhoneNumberSchema,
  RequestOtpSchema,
  DriverShiftLoginSchema,
  TelemetryPointSchema,
  TelemetryBatchPayloadSchema,
  ClaimStudentSchema,
  VerifyHandoverPinSchema,
  PreTripSafetyCheckSchema,
  ReportAbsenceSchema,
  CreateRouteSchema,
} from '../dist/index.js';

describe('1. Authentication & Phone Number Validators', () => {
  test('Accepts valid Indian mobile numbers in E.164 format', () => {
    const validNumbers = [
      '+919876543210',
      '+918123456789',
      '+917012345678',
      '+916987654321',
    ];
    for (const num of validNumbers) {
      assert.equal(IndianPhoneNumberSchema.safeParse(num).success, true);
    }
  });

  test('Rejects invalid phone numbers', () => {
    const invalidNumbers = [
      '9876543210',       // Missing country code
      '+915876543210',     // Invalid Indian mobile start digit (5)
      '+91987654321',      // Too short (9 digits)
      '+9198765432100',    // Too long (11 digits)
      '+14155552671',      // US number
      'invalid-phone',     // Non-numeric
    ];
    for (const num of invalidNumbers) {
      assert.equal(IndianPhoneNumberSchema.safeParse(num).success, false);
    }
  });

  test('Validates driver shift login credentials', () => {
    const validShift = {
      phoneNumber: '+919876543210',
      pin: '4821',
      vehiclePlateNumber: 'TS09UA1234',
      deviceFingerprint: 'dfp_test_device_123',
    };
    assert.equal(DriverShiftLoginSchema.safeParse(validShift).success, true);

    const invalidPin = { ...validShift, pin: '12' }; // Too short
    assert.equal(DriverShiftLoginSchema.safeParse(invalidPin).success, false);

    const nonNumericPin = { ...validShift, pin: 'abcd' };
    assert.equal(DriverShiftLoginSchema.safeParse(nonNumericPin).success, false);
  });
});

describe('2. Telemetry Ingestion Validators', () => {
  test('Enforces speed limit <= 110 km/h and lat/lng ranges', () => {
    const validPoint = {
      idempotencyKey: 'c1f7a08b-4a58-4c91-9c12-32a76f62e841',
      latitude: 17.448291,
      longitude: 78.375821,
      speedKmh: 42.5,
      heading: 180.0,
      accuracyMeters: 5.2,
      deviceRecordedAt: '2026-11-02T16:30:00.000Z',
    };
    assert.equal(TelemetryPointSchema.safeParse(validPoint).success, true);

    // Speed violation (> 110 km/h)
    const speedingPoint = { ...validPoint, speedKmh: 125.0 };
    const speedResult = TelemetryPointSchema.safeParse(speedingPoint);
    assert.equal(speedResult.success, false);

    // Latitude out of bounds
    const invalidLat = { ...validPoint, latitude: 95.0 };
    assert.equal(TelemetryPointSchema.safeParse(invalidLat).success, false);
  });

  test('Validates telemetry batch payload size', () => {
    const batch = {
      tripId: 'c1f7a08b-4a58-4c91-9c12-32a76f62e841',
      deviceId: 'dfp_test_device_123',
      batteryPct: 85,
      isCharging: false,
      points: [
        {
          idempotencyKey: 'e5b12854-8c82-4f3b-8215-9a8b1c2d3e4f',
          latitude: 17.448291,
          longitude: 78.375821,
          speedKmh: 30.0,
          heading: 90.0,
          accuracyMeters: 4.0,
          deviceRecordedAt: '2026-11-02T16:30:00.000Z',
        },
      ],
    };
    assert.equal(TelemetryBatchPayloadSchema.safeParse(batch).success, true);

    // Empty batch should fail
    const emptyBatch = { ...batch, points: [] };
    assert.equal(TelemetryBatchPayloadSchema.safeParse(emptyBatch).success, false);
  });
});

describe('3. Student Custody & Handover Validators', () => {
  test('Validates Student Registration Token (SRT) format', () => {
    const validClaim = {
      admissionNumber: 'DPS-2024-4821',
      registrationToken: 'SRT-882-991',
      relationshipType: 'MOTHER',
    };
    assert.equal(ClaimStudentSchema.safeParse(validClaim).success, true);

    const invalidToken = { ...validClaim, registrationToken: 'WRONG-TOKEN' };
    assert.equal(ClaimStudentSchema.safeParse(invalidToken).success, false);
  });

  test('Validates 4-digit Handover PIN verification', () => {
    const validHandover = {
      studentId: 'c1f7a08b-4a58-4c91-9c12-32a76f62e841',
      handoverPin: '6824',
    };
    assert.equal(VerifyHandoverPinSchema.safeParse(validHandover).success, true);

    const invalidHandover = { ...validHandover, handoverPin: '123' }; // 3 digits
    assert.equal(VerifyHandoverPinSchema.safeParse(invalidHandover).success, false);
  });
});

describe('4. Pre-Trip Safety Checklist Validator', () => {
  test('Mandates all 4 safety checkboxes must be explicitly TRUE', () => {
    const compliantChecklist = {
      firstAidVerified: true,
      fireExtinguisherVerified: true,
      emergencyExitUnlocked: true,
      driverFitnessConfirmed: true,
    };
    assert.equal(PreTripSafetyCheckSchema.safeParse(compliantChecklist).success, true);

    // Any false should fail to activate the trip
    const nonCompliant = { ...compliantChecklist, fireExtinguisherVerified: false };
    assert.equal(PreTripSafetyCheckSchema.safeParse(nonCompliant).success, false);
  });
});

describe('5. Route & Absence Validators', () => {
  test('Validates route creation with ordered stops', () => {
    const route = {
      schoolId: 'c1f7a08b-4a58-4c91-9c12-32a76f62e841',
      name: 'Route 4A - Kondapur Morning',
      routeType: 'MORNING_PICKUP',
      estimatedDurationMinutes: 45,
      stops: [
        {
          sequenceIndex: 1,
          stopName: 'My Home Mangala Gate',
          latitude: 17.46821,
          longitude: 78.35412,
          geofenceRadiusMeters: 50,
          plannedArrivalTime: '07:15:00',
        },
      ],
    };
    assert.equal(CreateRouteSchema.safeParse(route).success, true);
  });

  test('Validates student absence reporting', () => {
    const absence = {
      absenceDate: '2026-11-03',
      session: 'MORNING',
      reason: 'Doctor appointment',
    };
    assert.equal(ReportAbsenceSchema.safeParse(absence).success, true);

    const invalidDate = { ...absence, absenceDate: '03-11-2026' };
    assert.equal(ReportAbsenceSchema.safeParse(invalidDate).success, false);
  });
});
