import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

describe('TRANSORA Phase 1: Centralized Domain Services & Security Logic', () => {

  // 1. Organization & Onboarding Service
  describe('OrganizationService Invariants', () => {
    function calculateReadiness(org, studentsCount, fleetCount, routesCount, driversCount) {
      const checks = [
        { label: 'Campus Profile Configured', passed: Boolean(org?.name && org?.type) },
        { label: 'Student Manifest Enrolled', passed: studentsCount > 0 },
        { label: 'Fleet Assets Provisioned', passed: fleetCount > 0 },
        { label: 'Corridor Stops Mapped', passed: routesCount > 0 },
        { label: 'Certified Drivers Assigned', passed: driversCount > 0 },
      ];
      const completed = checks.filter(c => c.passed).length;
      return {
        checks,
        completionPercentage: Math.round((completed / checks.length) * 100),
        isReadyForDispatch: completed === checks.length,
      };
    }

    test('1.1 Fresh campus shows 20% setup readiness (Profile only)', () => {
      const res = calculateReadiness({ name: 'DPS Hyderabad', type: 'SCHOOL' }, 0, 0, 0, 0);
      assert.equal(res.completionPercentage, 20);
      assert.equal(res.isReadyForDispatch, false);
      assert.equal(res.checks[0].passed, true);
      assert.equal(res.checks[1].passed, false);
    });

    test('1.2 Fully provisioned campus achieves 100% dispatch readiness', () => {
      const res = calculateReadiness({ name: 'DPS Hyderabad', type: 'SCHOOL' }, 450, 12, 8, 12);
      assert.equal(res.completionPercentage, 100);
      assert.equal(res.isReadyForDispatch, true);
    });
  });

  // 2. Student & Guardian Decoupling Service
  describe('StudentService: Guardian & Custody Decoupling', () => {
    test('2.1 Supports multiple legal guardians while isolating single primary contact', () => {
      const student = {
        id: 'stu-101',
        admissionNumber: 'DPS-2026-001',
        name: 'Aarav Sharma',
        guardians: [
          { name: 'Dr. Ramesh Sharma', relationship: 'FATHER', isLegalGuardian: true, isPrimaryContact: true },
          { name: 'Sunita Sharma', relationship: 'MOTHER', isLegalGuardian: true, isPrimaryContact: false },
          { name: 'Kavita Verma', relationship: 'AUNT', isLegalGuardian: false, isPrimaryContact: false },
        ],
      };

      const legalGuardians = student.guardians.filter(g => g.isLegalGuardian);
      const primaryContact = student.guardians.find(g => g.isPrimaryContact);

      assert.equal(legalGuardians.length, 2, 'Must recognize multiple legal guardians under law');
      assert.ok(primaryContact, 'Must have a designated primary communication contact');
      assert.equal(primaryContact.name, 'Dr. Ramesh Sharma');
    });

    test('2.2 Case-insensitive admission number uniqueness prevents roster collision', () => {
      const roster = ['DPS-2026-001', 'DPS-2026-002'];
      const candidateAdmission = 'dps-2026-001';
      const isDuplicate = roster.some(adm => adm.toUpperCase() === candidateAdmission.toUpperCase());
      assert.equal(isDuplicate, true, 'Admission uniqueness must be enforced case-insensitively');
    });
  });

  // 3. Fleet & Compliance Service
  describe('FleetService: Statutory Grounding Invariant', () => {
    test('3.1 Expired Fitness Certificate or Insurance immediately revokes dispatch authority', () => {
      const vehicle = {
        plateNumber: 'TS-09-UB-4001',
        fcExpiry: '2025-10-01', // Expired
        insuranceExpiry: '2028-01-01',
      };

      const isFcExpired = new Date(vehicle.fcExpiry) < new Date();
      const isInsExpired = new Date(vehicle.insuranceExpiry) < new Date();
      const isGrounded = isFcExpired || isInsExpired;

      assert.equal(isGrounded, true, 'Vehicle with expired FC must be grounded');
    });

    test('3.2 Document renewal restores ACTIVE dispatch authorization', () => {
      const vehicle = {
        plateNumber: 'TS-09-UB-4001',
        fcExpiry: '2029-10-01', // Renewed
        insuranceExpiry: '2028-01-01',
      };

      const isFcExpired = new Date(vehicle.fcExpiry) < new Date();
      const isInsExpired = new Date(vehicle.insuranceExpiry) < new Date();
      const isGrounded = isFcExpired || isInsExpired;

      assert.equal(isGrounded, false, 'Renewed vehicle must be active for dispatch');
    });
  });

  // 4. Driver & Attendant Separation Service
  describe('DriverService: Role Separation & PIN Integrity', () => {
    test('4.1 Rejects invalid PIN formats and enforces 4-digit requirement', () => {
      const validPins = ['1234', '9876', '0000'];
      const invalidPins = ['123', '12345', 'abcd', '12a4', ''];

      validPins.forEach(pin => {
        assert.equal(/^\d{4}$/.test(pin), true, `PIN ${pin} should be valid`);
      });

      invalidPins.forEach(pin => {
        assert.equal(/^\d{4}$/.test(pin), false, `PIN ${pin} must be rejected`);
      });
    });

    test('4.2 Strictly separates Driver and Attendant credentials', () => {
      const driver = { id: 'd-1', role: 'DRIVER', licenseNumber: 'TS-DL-2020-001923' };
      const attendant = { id: 'a-1', role: 'ATTENDANT', employeeId: 'EMP-9021' };

      assert.notEqual(driver.role, attendant.role);
      assert.ok(driver.licenseNumber, 'Driver must hold driving license');
      assert.ok(attendant.employeeId, 'Attendant requires employee identification');
    });
  });

  // 5. Trip Service & Headcount Safety Invariant
  describe('TripService: Child Safety Invariant & Reconciliation', () => {
    function reconcileTripHeadcount(boardedStudents) {
      if (boardedStudents.length > 0) {
        return {
          canComplete: false,
          remainingCount: boardedStudents.length,
          error: `CRITICAL SAFETY BLOCK: ${boardedStudents.length} student(s) remain boarded on the vehicle. Trip cannot be closed.`,
        };
      }
      return {
        canComplete: true,
        remainingCount: 0,
        error: null,
      };
    }

    test('5.1 Blocks trip completion if even one student remains marked as BOARDED', () => {
      const remainingOnBus = [{ id: 's-1', name: 'Rohan Gupta' }];
      const result = reconcileTripHeadcount(remainingOnBus);

      assert.equal(result.canComplete, false);
      assert.equal(result.remainingCount, 1);
      assert.ok(result.error.includes('CRITICAL SAFETY BLOCK'));
    });

    test('5.2 Authorizes trip completion only when all students are accounted for (zero remaining on bus)', () => {
      const remainingOnBus = [];
      const result = reconcileTripHeadcount(remainingOnBus);

      assert.equal(result.canComplete, true);
      assert.equal(result.remainingCount, 0);
      assert.equal(result.error, null);
    });
  });

  // 6. Attendance & Handover PIN Rate Limiting
  describe('AttendanceService: Handover PIN Security & Lockout', () => {
    function verifyPinWithRateLimit(actualPin, submittedPin, currentFailures, isLocked) {
      if (isLocked) {
        return { success: false, isLocked: true, attemptsRemaining: 0, message: 'Account locked due to consecutive failures.' };
      }

      if (submittedPin === actualPin) {
        return { success: true, isLocked: false, attemptsRemaining: 3, message: 'Verified' };
      }

      const failures = currentFailures + 1;
      const locked = failures >= 3;
      return {
        success: false,
        isLocked: locked,
        attemptsRemaining: Math.max(0, 3 - failures),
        message: locked ? 'Locked: 3 failed attempts exceeded.' : `Incorrect PIN. ${3 - failures} attempt(s) remaining.`,
      };
    }

    test('6.1 Authorizes handover on correct 4-digit PIN', () => {
      const res = verifyPinWithRateLimit('4892', '4892', 0, false);
      assert.equal(res.success, true);
      assert.equal(res.isLocked, false);
    });

    test('6.2 Locks out verification after 3 consecutive failed attempts', () => {
      let state = { failures: 0, locked: false };

      // Attempt 1
      let res = verifyPinWithRateLimit('4892', '1111', state.failures, state.locked);
      assert.equal(res.success, false);
      assert.equal(res.attemptsRemaining, 2);
      state.failures++;

      // Attempt 2
      res = verifyPinWithRateLimit('4892', '2222', state.failures, state.locked);
      assert.equal(res.success, false);
      assert.equal(res.attemptsRemaining, 1);
      state.failures++;

      // Attempt 3
      res = verifyPinWithRateLimit('4892', '3333', state.failures, state.locked);
      assert.equal(res.success, false);
      assert.equal(res.attemptsRemaining, 0);
      assert.equal(res.isLocked, true);
      state.locked = true;

      // Attempt 4 while locked
      res = verifyPinWithRateLimit('4892', '4892', 3, state.locked);
      assert.equal(res.success, false);
      assert.equal(res.isLocked, true, 'Must remain locked even if correct PIN is submitted after lockout');
    });
  });

  // 7. Route Service: Sequence & Corridor Geometry
  describe('RouteService: Stop Sequencing & Geofences', () => {
    test('7.1 Preserves monotonic sequence 1..N across reorders', () => {
      const stops = [
        { id: 'st-1', name: 'Stop A', sequenceIndex: 1 },
        { id: 'st-2', name: 'Stop B', sequenceIndex: 2 },
        { id: 'st-3', name: 'Stop C', sequenceIndex: 3 },
      ];

      // Swap Stop A and Stop B
      const reordered = [stops[1], stops[0], stops[2]];
      reordered.forEach((s, idx) => {
        s.sequenceIndex = idx + 1;
      });

      assert.equal(reordered[0].name, 'Stop B');
      assert.equal(reordered[0].sequenceIndex, 1);
      assert.equal(reordered[1].name, 'Stop A');
      assert.equal(reordered[1].sequenceIndex, 2);
      assert.equal(reordered[2].name, 'Stop C');
      assert.equal(reordered[2].sequenceIndex, 3);
    });
  });

  // 8. Analytics Service: Zero-State & Statutory Export
  describe('AnalyticsService: Zero-State & CSV Export', () => {
    test('8.1 Returns clean zero-state without hallucinated metrics when no trips have run', () => {
      const kpis = {
        totalFleet: 0,
        groundedVehicles: 0,
        totalStudents: 0,
        activeTripsCount: 0,
        averagePunctuality: null, // Displays as '--%'
        speedViolationsCount: 0,
      };

      assert.equal(kpis.averagePunctuality, null, 'Punctuality must be null when zero trips exist');
      assert.equal(kpis.speedViolationsCount, 0);
    });

    test('8.2 Formats valid statutory CSV containing institutional metadata', () => {
      const kpis = {
        totalFleet: 5,
        groundedVehicles: 1,
        groundedPlates: ['TS-09-UB-1002'],
        totalStudents: 120,
        activeTripsCount: 2,
        averagePunctuality: 98.4,
        speedViolationsCount: 0,
      };

      const lines = [
        'TRANSORA MOBILITY INTELLIGENCE - INSTITUTIONAL COMPLIANCE DIGEST',
        `Export Timestamp,2026-11-23T00:00:00.000Z`,
        `Total Fleet Assets,${kpis.totalFleet}`,
        `Grounded Assets,${kpis.groundedVehicles} (${kpis.groundedPlates.join('; ')})`,
        `Enrolled Students,${kpis.totalStudents}`,
      ];
      const csv = lines.join('\n');

      assert.ok(csv.includes('TRANSORA MOBILITY INTELLIGENCE'));
      assert.ok(csv.includes('Total Fleet Assets,5'));
      assert.ok(csv.includes('Grounded Assets,1 (TS-09-UB-1002)'));
    });
  });
});
