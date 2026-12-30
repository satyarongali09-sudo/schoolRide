import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
import {
  buildSchoolRideCssVariables,
  SCHOOLRIDE_COLORS,
  SCHOOLRIDE_DEMO_SEED,
} from '../../packages/types/dist/index.js';

const require = createRequire(import.meta.url);

function loadTsModule(relativePath, globals = {}) {
  const fullPath = path.resolve(process.cwd(), relativePath);
  const source = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  const context = vm.createContext({
    module: mod,
    exports: mod.exports,
    require: (id) => {
      if (id === 'papaparse') {
        return require(path.resolve(process.cwd(), 'node_modules/papaparse'));
      }
      if (id === 'xlsx') {
        return require(path.resolve(process.cwd(), 'node_modules/xlsx'));
      }
      return require(id);
    },
    console,
    Date,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    JSON,
    Math,
    Promise,
    setTimeout,
    clearTimeout,
    ...globals,
  });

  const fn = new vm.Script(transpiled.outputText, { filename: fullPath });
  fn.runInContext(context);
  return mod.exports;
}

const sheetEngine = loadTsModule('apps/web/src/lib/sheet-engine.ts');

describe('SCHOOLRIDE Sheet Engine, Design System & Storage Sanitizer Verification', () => {
  test('1. Normalizes header aliases and 10-digit Indian phone numbers for Students', () => {
    const result = sheetEngine.validateSheetRows('students', [
      {
        'Admission No': 'sch-2026-901',
        FirstName: 'Kavya',
        'Last Name': 'Nair',
        Class: '6',
        Section: 'b',
        'Parent Name': 'Meera Nair',
        Mobile: '9876509988',
      },
    ]);

    assert.equal(result.total, 1);
    assert.equal(result.validCount, 1);
    assert.equal(result.invalidCount, 0);
    assert.equal(result.validRows[0].admission_number, 'SCH-2026-901');
    assert.equal(result.validRows[0].guardian_phone, '+919876509988');
    assert.equal(result.validRows[0].section, 'B');
  });

  test('2. Detects duplicate admission numbers and invalid phone formats per cell', () => {
    const result = sheetEngine.validateSheetRows('students', [
      {
        admission_number: 'SCH-100',
        first_name: 'Aarav',
        grade: '4',
        guardian_phone: '9876543210',
      },
      {
        admission_number: 'SCH-100',
        first_name: 'Diya',
        grade: '4',
        guardian_phone: '12345',
      },
    ]);

    assert.equal(result.validCount, 1);
    assert.equal(result.invalidCount, 1);
    assert.ok(result.cellErrors[1].admission_number.includes('Duplicate'));
    assert.ok(result.cellErrors[1].guardian_phone.includes('Indian mobile'));
  });

  test('3. Normalizes Fleet AUTO_RICKSHAW -> AUTO and validates capacity & dates', () => {
    const result = sheetEngine.validateSheetRows('fleet', [
      {
        'Bus Plate': 'ts 09 ub 7788',
        Type: 'AUTO_RICKSHAW',
        Capacity: '6',
        'FC Expiry': '2027-08-01',
      },
    ]);

    assert.equal(result.validCount, 1);
    assert.equal(result.validRows[0].plate_number, 'TS-09-UB-7788');
    assert.equal(result.validRows[0].vehicle_type, 'AUTO');
  });

  test('4. Validates Drivers & Attendants roles and 4-digit shift PIN', () => {
    const result = sheetEngine.validateSheetRows('drivers', [
      {
        full_name: 'Ramesh Kumar',
        phone_number: '9876510001',
        role: 'DRIVER',
        license_number: 'TS-0920150041221',
        default_shift_pin: '1234',
      },
      {
        full_name: 'Lakshmi Devi',
        phone_number: '9876510002',
        role: 'ATTENDANT',
        default_shift_pin: '99',
      },
    ]);

    assert.equal(result.validCount, 1);
    assert.equal(result.invalidCount, 1);
    assert.ok(result.cellErrors[1].default_shift_pin.includes('4 digits'));
  });

  test('5. Validates Routes stop sequences and normalizes AM/PM times to 24h HH:MM', () => {
    const result = sheetEngine.validateSheetRows('routes', [
      {
        route_code: 'rt-01',
        route_name: 'North Corridor',
        session_type: 'MORNING',
        stop_sequence: '1',
        stop_name: 'Stop Alpha',
        scheduled_pickup_time: '06:45 AM',
      },
      {
        route_code: 'rt-01',
        route_name: 'North Corridor',
        session_type: 'AFTERNOON',
        stop_sequence: '1',
        stop_name: 'Campus Gate',
        scheduled_pickup_time: '03:15 PM',
      },
    ]);

    assert.equal(result.validCount, 2);
    assert.equal(result.validRows[0].scheduled_pickup_time, '06:45');
    assert.equal(result.validRows[1].scheduled_pickup_time, '15:15');
  });

  test('6. Parses tab-separated Excel/Sheets clipboard paste both with and without headers', () => {
    const tsvWithHeaders =
      'admission_number\tfirst_name\tlast_name\tgrade\tsection\tguardian_name\tguardian_phone\n' +
      'SCH-2026-501\tRiya\tVerma\t7\tA\tAmit Verma\t9876505555';
    const parsedWithHeader = sheetEngine.parseClipboardGrid(tsvWithHeaders, 'students');
    assert.equal(parsedWithHeader.length, 1);
    assert.equal(parsedWithHeader[0].admission_number, 'SCH-2026-501');
    assert.equal(parsedWithHeader[0].guardian_phone, '+919876505555');

    const tsvNoHeader = 'SCH-2026-502\tKabir\tDas\t8\tB\tSonal Das\t9876506666';
    const parsedPositional = sheetEngine.parseClipboardGrid(tsvNoHeader, 'students');
    assert.equal(parsedPositional.length, 1);
    assert.equal(parsedPositional[0].first_name, 'Kabir');
    assert.equal(parsedPositional[0].guardian_phone, '+919876506666');
  });

  test('7. Storage sanitizer preserves newly imported template records across repeated runs', () => {
    const store = new Map();
    const mockLocalStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    };

    const sanitizer = loadTsModule('apps/web/src/lib/storage-sanitizer.ts', {
      window: {},
      localStorage: mockLocalStorage,
    });

    // Simulate pre-existing legacy fixture + v1 clean run
    store.set(
      'schoolride_saved_students',
      JSON.stringify([
        { admissionNumber: 'DPS-2026-001', firstName: 'Legacy' },
        { admissionNumber: 'DPS-2026-101', firstName: 'Imported' },
      ])
    );
    store.set(
      'schoolride_saved_drivers',
      JSON.stringify([{ id: 'drv-1', fullName: 'Ramesh Kumar' }])
    );

    sanitizer.cleanLegacyMockStorage();
    const studentsAfterFirst = JSON.parse(store.get('schoolride_saved_students'));
    assert.equal(studentsAfterFirst.length, 1);
    assert.equal(studentsAfterFirst[0].admissionNumber, 'DPS-2026-101');

    const driversAfterFirst = JSON.parse(store.get('schoolride_saved_drivers'));
    assert.equal(driversAfterFirst.length, 1);
    assert.equal(driversAfterFirst[0].fullName, 'Ramesh Kumar');

    // Second run must be a no-op once flag is set
    store.set(
      'schoolride_saved_students',
      JSON.stringify([{ admissionNumber: 'DPS-2026-001', firstName: 'UserAdded' }])
    );
    sanitizer.cleanLegacyMockStorage();
    assert.equal(JSON.parse(store.get('schoolride_saved_students')).length, 1);
  });

  test('8. Auto-generates Parent App SRT claim token when omitted and preserves explicit SRT token', () => {
    const res = sheetEngine.validateSheetRows('students', [
      {
        admission_number: 'sch-2026-901',
        first_name: 'Kavya',
        grade: '6',
        guardian_phone: '9876509988',
      },
      {
        admission_number: 'DPS-2024-0103',
        first_name: 'Vihaan',
        grade: '5',
        guardian_phone: '9876543222',
        registration_token: 'SRT-103-VIHAAN',
      },
    ]);

    assert.equal(res.validCount, 2);
    assert.equal(res.validRows[0].registration_token, 'SRT-901-KAVYA');
    assert.equal(res.validRows[1].registration_token, 'SRT-103-VIHAAN');
  });

  test('9. Validates 6th Custody & Handover PINs sheet rules', () => {
    const res = sheetEngine.validateSheetRows('custody', [
      {
        admission_number: 'DPS-2024-0103',
        recipient_name: 'Meena Sharma',
        recipient_phone: '9876509988',
        relationship: 'UNCLE_AUNT',
        handover_pin: '7829',
        authorized_date: '2026-12-13',
      },
      {
        admission_number: 'DPS-2024-0101',
        recipient_name: 'Invalid Delegate',
        recipient_phone: '12345',
        handover_pin: '12',
      },
    ]);

    assert.equal(res.validCount, 1);
    assert.equal(res.invalidCount, 1);
    assert.equal(res.validRows[0].recipient_phone, '+919876509988');
    assert.equal(res.validRows[0].handover_pin, '7829');
    assert.ok(res.cellErrors[1].recipient_phone.includes('Indian mobile'));
    assert.ok(res.cellErrors[1].handover_pin.includes('4 digits'));
  });

  test('10. Interconnected @schoolride/types CSS variables & mobile demo seed', () => {
    const baseVars = buildSchoolRideCssVariables();
    assert.equal(baseVars['--sr-bg'], '#FAF7F2');
    assert.equal(baseVars['--sr-primary'], SCHOOLRIDE_COLORS.primary);
    assert.equal(baseVars['--sr-primary'], '#F6BD41');

    const overridden = buildSchoolRideCssVariables({
      primary: '#2E9E76',
      background: '#F7FAF8',
      fontSans: '"Inter", sans-serif',
    });
    assert.equal(overridden['--sr-primary'], '#2E9E76');
    assert.equal(overridden['--sr-bg'], '#F7FAF8');
    assert.equal(overridden['--sr-font-sans'], '"Inter", sans-serif');

    assert.equal(SCHOOLRIDE_DEMO_SEED.students[2].registration_token, 'SRT-103-VIHAAN');
    assert.equal(SCHOOLRIDE_DEMO_SEED.fleet[0].plate_number, 'TS-09-UA-0001');
    assert.equal(SCHOOLRIDE_DEMO_SEED.custody[0].handover_pin, '7829');
  });
});
