import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { IndianPhoneNumberSchema } from '@schoolride/validators';

describe('Admin Bulk CSV Importer Validation Engine', () => {
  function validateCsvRow(row, seenAdmissions = new Set()) {
    const errors = [];

    const admission_number = (row.admission_number || '').trim().toUpperCase();
    const first_name = (row.first_name || '').trim();
    const last_name = (row.last_name || '').trim();
    const grade = (row.grade || '').trim();
    const section = (row.section || '').trim().toUpperCase();
    const guardian_phone = (row.guardian_phone || '').trim();

    if (!admission_number) {
      errors.push({ field: 'admission_number', message: 'Missing admission number' });
    } else if (seenAdmissions.has(admission_number)) {
      errors.push({ field: 'admission_number', message: `Duplicate admission number in CSV: ${admission_number}` });
    } else {
      seenAdmissions.add(admission_number);
    }

    if (!first_name) {
      errors.push({ field: 'first_name', message: 'First name is required' });
    }

    if (!grade) {
      errors.push({ field: 'grade', message: 'Grade/Class is required' });
    }

    if (!guardian_phone) {
      errors.push({ field: 'guardian_phone', message: 'Guardian mobile number is required' });
    } else {
      const phoneValidation = IndianPhoneNumberSchema.safeParse(guardian_phone);
      if (!phoneValidation.success) {
        errors.push({
          field: 'guardian_phone',
          message: 'Invalid Indian mobile format (must be E.164, e.g. +919876543210)',
        });
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      data: {
        admission_number,
        first_name,
        last_name,
        grade,
        section,
        guardian_phone,
      },
    };
  }

  test('1. Valid Row: Accepts well-formed student with E.164 phone', () => {
    const row = {
      admission_number: 'DPS-2026-101',
      first_name: 'Aarav',
      last_name: 'Sharma',
      grade: '4',
      section: 'B',
      guardian_name: 'Vikram Sharma',
      guardian_phone: '+919876543210',
    };

    const result = validateCsvRow(row);
    assert.equal(result.isValid, true);
    assert.equal(result.errors.length, 0);
    assert.equal(result.data.admission_number, 'DPS-2026-101');
  });

  test('2. Missing Required Fields: Flags missing admission number and first name', () => {
    const row = {
      admission_number: '',
      first_name: '',
      last_name: 'Gupta',
      grade: '3',
      section: 'A',
      guardian_phone: '+919876543210',
    };

    const result = validateCsvRow(row);
    assert.equal(result.isValid, false);
    assert.equal(result.errors.length, 2);
    assert.ok(result.errors.some((e) => e.field === 'admission_number'));
    assert.ok(result.errors.some((e) => e.field === 'first_name'));
  });

  test('3. Phone Format: Rejects non-E.164 or invalid Indian telecom codes', () => {
    const invalidPhones = ['9876543210', '+14155552671', '+911234567890', 'invalid-phone'];

    for (const phone of invalidPhones) {
      const row = {
        admission_number: `DPS-TEST-${Math.random()}`,
        first_name: 'Test',
        last_name: 'Student',
        grade: '1',
        section: 'A',
        guardian_phone: phone,
      };

      const result = validateCsvRow(row);
      assert.equal(result.isValid, false, `Expected ${phone} to be rejected`);
      assert.ok(result.errors.some((e) => e.field === 'guardian_phone'));
    }
  });

  test('4. Duplicate Admission Numbers: Rejects collisions within the same batch', () => {
    const seenAdmissions = new Set();
    const row1 = {
      admission_number: 'DPS-DUP-001',
      first_name: 'First',
      last_name: 'Student',
      grade: '2',
      section: 'A',
      guardian_phone: '+919876500001',
    };

    const row2 = {
      admission_number: 'dps-dup-001', // case-insensitive collision
      first_name: 'Second',
      last_name: 'Student',
      grade: '2',
      section: 'B',
      guardian_phone: '+919876500002',
    };

    const res1 = validateCsvRow(row1, seenAdmissions);
    assert.equal(res1.isValid, true, 'First occurrence should pass');

    const res2 = validateCsvRow(row2, seenAdmissions);
    assert.equal(res2.isValid, false, 'Duplicate occurrence must be flagged');
    assert.ok(res2.errors.some((e) => e.field === 'admission_number' && e.message.includes('Duplicate')));
  });
});
