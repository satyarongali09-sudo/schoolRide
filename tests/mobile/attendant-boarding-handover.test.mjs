import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

describe('Attendant Safety & Student Boarding/Handover Verification Suite', () => {
  const students = [
    {
      id: 'stu-101',
      name: 'Aarav Sharma',
      admissionNumber: 'DPS-2024-0101',
      stopId: 'st-1',
      boardingStatus: 'PENDING',
      temporaryHandover: {
        pin: '7829',
        authorizedName: 'Kavita Verma (Neighbor)',
      },
    },
    {
      id: 'stu-102',
      name: 'Diya Patel',
      admissionNumber: 'DPS-2024-0102',
      stopId: 'st-1',
      boardingStatus: 'PENDING',
    },
  ];

  function confirmBoarding(studentId) {
    const student = students.find((s) => s.id === studentId);
    if (!student) return false;
    student.boardingStatus = 'BOARDED';
    return true;
  }

  function confirmDropOff(studentId) {
    const student = students.find((s) => s.id === studentId);
    if (!student) return false;
    student.boardingStatus = 'DROPPED';
    return true;
  }

  function reportAbsence(studentId, isAbsent) {
    const student = students.find((s) => s.id === studentId);
    if (!student) return false;
    student.boardingStatus = isAbsent ? 'ABSENT' : 'PENDING';
    return true;
  }

  function verifyHandoverPin(studentId, pin) {
    if (!/^\d{4}$/.test(pin)) {
      return { success: false, message: 'Handover PIN must be 4 digits' };
    }

    const student = students.find((s) => s.id === studentId);
    if (!student?.temporaryHandover) {
      return { success: false, message: 'No temporary handover registered for student' };
    }

    if (student.temporaryHandover.pin !== pin) {
      return { success: false, message: 'Incorrect Handover PIN. Custody transfer rejected.' };
    }

    student.boardingStatus = 'DROPPED';
    return { success: true, recipient: student.temporaryHandover.authorizedName };
  }

  test('1. Initial State: Newly dispatched trip lists students as PENDING', () => {
    assert.equal(students[0].boardingStatus, 'PENDING');
    assert.equal(students[1].boardingStatus, 'PENDING');
  });

  test('2. One-Tap Boarding: Transitions student to BOARDED status at pickup stop', () => {
    const res = confirmBoarding('stu-101');
    assert.equal(res, true);
    assert.equal(students[0].boardingStatus, 'BOARDED');
  });

  test('3. One-Tap Drop-Off: Transitions student to DROPPED status at destination', () => {
    const res = confirmDropOff('stu-101');
    assert.equal(res, true);
    assert.equal(students[0].boardingStatus, 'DROPPED');
  });

  test('4. Absence Reporting: Toggles student status to ABSENT and syncs with roster', () => {
    const res = reportAbsence('stu-102', true);
    assert.equal(res, true);
    assert.equal(students[1].boardingStatus, 'ABSENT');

    // Toggle back to attending
    reportAbsence('stu-102', false);
    assert.equal(students[1].boardingStatus, 'PENDING');
  });

  test('5. Temporary Handover PIN: Matching 4-digit PIN authorizes handover to non-guardian', () => {
    const res = verifyHandoverPin('stu-101', '7829');
    assert.equal(res.success, true);
    assert.equal(res.recipient, 'Kavita Verma (Neighbor)');
    assert.equal(students[0].boardingStatus, 'DROPPED');
  });

  test('6. Handover PIN Tamper Protection: Wrong PIN rejects custody transfer', () => {
    const res = verifyHandoverPin('stu-101', '0000');
    assert.equal(res.success, false);
    assert.match(res.message, /Incorrect Handover PIN/);
  });

  test('7. Unauthorized Handover Rejection: Blocked when parent has not registered daily handover', () => {
    const res = verifyHandoverPin('stu-102', '1234'); // stu-102 has no temporaryHandover registered
    assert.equal(res.success, false);
    assert.match(res.message, /No temporary handover registered/);
  });
});
