import Papa from 'papaparse';
import * as XLSX from 'xlsx';

export type SheetType = 'students' | 'fleet' | 'drivers' | 'routes' | 'assignments' | 'custody';

export function buildRegistrationToken(admissionNumber: string, firstName: string): string {
  const cleanAdm = (admissionNumber || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const suffix = cleanAdm.slice(-3) || '001';
  const cleanName =
    (firstName || 'STUDENT')
      .replace(/[^A-Z0-9]/gi, '')
      .toUpperCase()
      .slice(0, 8) || 'STUDENT';
  return `SRT-${suffix}-${cleanName}`;
}

export interface SheetColumnSpec {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'time' | 'select';
  required?: boolean;
  placeholder?: string;
  options?: string[];
  width?: string;
  aliases: string[];
}

export interface SheetDefinition {
  type: SheetType;
  label: string;
  shortLabel: string;
  description: string;
  filename: string;
  columns: SheetColumnSpec[];
  sampleRows: Record<string, string>[];
}

export interface ValidatedSheetResult {
  total: number;
  validCount: number;
  invalidCount: number;
  validRows: Record<string, string>[];
  normalizedRows: Record<string, string>[];
  cellErrors: Record<number, Record<string, string>>;
  rowErrors: { rowIndex: number; rowNumber: number; field: string; message: string }[];
}

export const SHEET_DEFINITIONS: Record<SheetType, SheetDefinition> = {
  students: {
    type: 'students',
    label: '1. Students & Guardians',
    shortLabel: 'Students',
    description: 'Enroll students with grade, section, primary guardian E.164 mobile, and Parent App SRT token.',
    filename: 'schoolride_students_roster',
    columns: [
      {
        key: 'admission_number',
        label: 'Admission No.',
        type: 'text',
        required: true,
        placeholder: 'SCH-2026-101',
        width: 'min-w-[140px]',
        aliases: ['admission_number', 'admission_no', 'admissionno', 'adm_no', 'student_id', 'roll_no', 'id'],
      },
      {
        key: 'first_name',
        label: 'First Name',
        type: 'text',
        required: true,
        placeholder: 'Aarav',
        width: 'min-w-[130px]',
        aliases: ['first_name', 'firstname', 'student_first_name', 'name'],
      },
      {
        key: 'last_name',
        label: 'Last Name',
        type: 'text',
        required: false,
        placeholder: 'Patel',
        width: 'min-w-[120px]',
        aliases: ['last_name', 'lastname', 'surname', 'student_last_name'],
      },
      {
        key: 'grade',
        label: 'Grade / Class',
        type: 'text',
        required: true,
        placeholder: '4',
        width: 'min-w-[100px]',
        aliases: ['grade', 'class', 'std', 'standard', 'year'],
      },
      {
        key: 'section',
        label: 'Section',
        type: 'text',
        required: false,
        placeholder: 'A',
        width: 'min-w-[85px]',
        aliases: ['section', 'sec', 'division'],
      },
      {
        key: 'guardian_name',
        label: 'Guardian Name',
        type: 'text',
        required: false,
        placeholder: 'Sunil Patel',
        width: 'min-w-[150px]',
        aliases: ['guardian_name', 'guardian', 'parent_name', 'primary_guardian', 'father_name', 'mother_name'],
      },
      {
        key: 'guardian_phone',
        label: 'Guardian Phone',
        type: 'text',
        required: true,
        placeholder: '+919876501111',
        width: 'min-w-[150px]',
        aliases: ['guardian_phone', 'phone', 'mobile', 'phone_number', 'parent_phone', 'contact_number'],
      },
      {
        key: 'registration_token',
        label: 'SRT App Token',
        type: 'text',
        required: false,
        placeholder: 'SRT-101-AARAV',
        width: 'min-w-[150px]',
        aliases: ['registration_token', 'srt_token', 'claim_token', 'app_token', 'token'],
      },
    ],
    sampleRows: [
      {
        admission_number: 'SCH-2026-101',
        first_name: 'Aarav',
        last_name: 'Patel',
        grade: '4',
        section: 'A',
        guardian_name: 'Sunil Patel',
        guardian_phone: '+919876501111',
        registration_token: 'SRT-101-AARAV',
      },
      {
        admission_number: 'SCH-2026-102',
        first_name: 'Diya',
        last_name: 'Sharma',
        grade: '3',
        section: 'B',
        guardian_name: 'Rekha Sharma',
        guardian_phone: '+919876502222',
        registration_token: 'SRT-102-DIYA',
      },
      {
        admission_number: 'SCH-2026-103',
        first_name: 'Vivaan',
        last_name: 'Reddy',
        grade: '5',
        section: 'A',
        guardian_name: 'Anil Reddy',
        guardian_phone: '+919876503333',
        registration_token: 'SRT-103-VIVAAN',
      },
      {
        admission_number: 'SCH-2026-104',
        first_name: 'Ananya',
        last_name: 'Iyer',
        grade: '2',
        section: 'C',
        guardian_name: 'Karthik Iyer',
        guardian_phone: '+919876504444',
        registration_token: 'SRT-104-ANANYA',
      },
    ],
  },
  fleet: {
    type: 'fleet',
    label: '2. Fleet & Compliance',
    shortLabel: 'Fleet',
    description: 'Register buses, vans, seating capacity, and statutory FC & Insurance expiry dates.',
    filename: 'schoolride_fleet_vehicles',
    columns: [
      {
        key: 'plate_number',
        label: 'Plate Number',
        type: 'text',
        required: true,
        placeholder: 'TS-09-UB-1201',
        width: 'min-w-[150px]',
        aliases: ['plate_number', 'plate', 'bus_plate', 'registration_number', 'reg_no', 'vehicle_number'],
      },
      {
        key: 'vehicle_type',
        label: 'Vehicle Type',
        type: 'select',
        required: true,
        options: ['BUS', 'MINIBUS', 'VAN', 'AUTO'],
        width: 'min-w-[120px]',
        aliases: ['vehicle_type', 'type', 'category'],
      },
      {
        key: 'passenger_capacity',
        label: 'Capacity',
        type: 'number',
        required: true,
        placeholder: '42',
        width: 'min-w-[100px]',
        aliases: ['passenger_capacity', 'capacity', 'seats', 'seating_capacity'],
      },
      {
        key: 'fc_expiry_date',
        label: 'FC Expiry',
        type: 'date',
        required: true,
        placeholder: '2027-05-15',
        width: 'min-w-[140px]',
        aliases: ['fc_expiry_date', 'fc_expiry', 'fitness_expiry', 'fitness_certificate_expiry'],
      },
      {
        key: 'insurance_expiry_date',
        label: 'Insurance Expiry',
        type: 'date',
        required: false,
        placeholder: '2027-08-20',
        width: 'min-w-[145px]',
        aliases: ['insurance_expiry_date', 'insurance_expiry', 'ins_expiry'],
      },
      {
        key: 'ownership_model',
        label: 'Ownership',
        type: 'select',
        required: false,
        options: ['CAPTIVE', 'LEASED', 'CONTRACTOR'],
        width: 'min-w-[130px]',
        aliases: ['ownership_model', 'ownership', 'model'],
      },
    ],
    sampleRows: [
      {
        plate_number: 'TS-09-UB-1201',
        vehicle_type: 'BUS',
        passenger_capacity: '42',
        fc_expiry_date: '2027-05-15',
        insurance_expiry_date: '2027-09-10',
        ownership_model: 'CAPTIVE',
      },
      {
        plate_number: 'TS-09-UB-1202',
        vehicle_type: 'BUS',
        passenger_capacity: '42',
        fc_expiry_date: '2027-06-20',
        insurance_expiry_date: '2027-10-15',
        ownership_model: 'CAPTIVE',
      },
      {
        plate_number: 'TS-09-UA-3401',
        vehicle_type: 'MINIBUS',
        passenger_capacity: '24',
        fc_expiry_date: '2027-04-10',
        insurance_expiry_date: '2027-07-01',
        ownership_model: 'LEASED',
      },
      {
        plate_number: 'TS-09-TC-8890',
        vehicle_type: 'VAN',
        passenger_capacity: '14',
        fc_expiry_date: '2027-12-30',
        insurance_expiry_date: '2027-12-30',
        ownership_model: 'CONTRACTOR',
      },
    ],
  },
  drivers: {
    type: 'drivers',
    label: '3. Drivers & Crew',
    shortLabel: 'Drivers & Crew',
    description: 'Onboard commercial drivers and bus attendants with licenses, badge IDs, and 4-digit PINs.',
    filename: 'schoolride_drivers_and_crew',
    columns: [
      {
        key: 'full_name',
        label: 'Full Name',
        type: 'text',
        required: true,
        placeholder: 'Ramesh Kumar',
        width: 'min-w-[160px]',
        aliases: ['full_name', 'name', 'driver_name', 'staff_name'],
      },
      {
        key: 'phone_number',
        label: 'Mobile (E.164)',
        type: 'text',
        required: true,
        placeholder: '+919876510001',
        width: 'min-w-[150px]',
        aliases: ['phone_number', 'phone', 'mobile', 'contact'],
      },
      {
        key: 'role',
        label: 'Staff Role',
        type: 'select',
        required: true,
        options: ['DRIVER', 'ATTENDANT'],
        width: 'min-w-[125px]',
        aliases: ['role', 'staff_role', 'designation'],
      },
      {
        key: 'license_number',
        label: 'License Number',
        type: 'text',
        required: false,
        placeholder: 'TS-0920150041221',
        width: 'min-w-[160px]',
        aliases: ['license_number', 'dl_number', 'license', 'driving_license'],
      },
      {
        key: 'license_expiry',
        label: 'License Expiry',
        type: 'date',
        required: false,
        placeholder: '2029-12-31',
        width: 'min-w-[140px]',
        aliases: ['license_expiry', 'dl_expiry', 'expiry_date'],
      },
      {
        key: 'employee_id',
        label: 'Badge / Emp ID',
        type: 'text',
        required: false,
        placeholder: 'ATT-2026-01',
        width: 'min-w-[130px]',
        aliases: ['employee_id', 'emp_id', 'badge_number', 'badge_id'],
      },
      {
        key: 'default_shift_pin',
        label: '4-Digit PIN',
        type: 'text',
        required: false,
        placeholder: '1234',
        width: 'min-w-[100px]',
        aliases: ['default_shift_pin', 'shift_pin', 'pin'],
      },
    ],
    sampleRows: [
      {
        full_name: 'Ramesh Kumar',
        phone_number: '+919876510001',
        role: 'DRIVER',
        license_number: 'TS-0920150041221',
        license_expiry: '2029-12-31',
        employee_id: '',
        default_shift_pin: '1234',
      },
      {
        full_name: 'Suresh Babu',
        phone_number: '+919876510002',
        role: 'DRIVER',
        license_number: 'TS-0920180098432',
        license_expiry: '2028-11-30',
        employee_id: '',
        default_shift_pin: '5678',
      },
      {
        full_name: 'Lakshmi Devi',
        phone_number: '+919876510003',
        role: 'ATTENDANT',
        license_number: '',
        license_expiry: '',
        employee_id: 'ATT-2026-01',
        default_shift_pin: '2468',
      },
      {
        full_name: 'Manjula Bai',
        phone_number: '+919876510004',
        role: 'ATTENDANT',
        license_number: '',
        license_expiry: '',
        employee_id: 'ATT-2026-02',
        default_shift_pin: '1357',
      },
    ],
  },
  routes: {
    type: 'routes',
    label: '4. Routes & Stops',
    shortLabel: 'Routes',
    description: 'Define morning/afternoon route corridors, sequenced stops, ETAs, and geofences.',
    filename: 'schoolride_routes_and_stops',
    columns: [
      {
        key: 'route_code',
        label: 'Route Code',
        type: 'text',
        required: true,
        placeholder: 'RT-01',
        width: 'min-w-[110px]',
        aliases: ['route_code', 'code', 'route_id'],
      },
      {
        key: 'route_name',
        label: 'Route Name',
        type: 'text',
        required: true,
        placeholder: 'North Corridor Express',
        width: 'min-w-[180px]',
        aliases: ['route_name', 'name', 'corridor_name'],
      },
      {
        key: 'session_type',
        label: 'Shift',
        type: 'select',
        required: true,
        options: ['MORNING', 'AFTERNOON'],
        width: 'min-w-[125px]',
        aliases: ['session_type', 'shift', 'route_type', 'session'],
      },
      {
        key: 'stop_sequence',
        label: 'Seq #',
        type: 'number',
        required: true,
        placeholder: '1',
        width: 'min-w-[80px]',
        aliases: ['stop_sequence', 'sequence', 'sequence_index', 'seq', 'order'],
      },
      {
        key: 'stop_name',
        label: 'Stop Name',
        type: 'text',
        required: true,
        placeholder: 'East Gate Main Road',
        width: 'min-w-[180px]',
        aliases: ['stop_name', 'stop', 'pickup_stop', 'waypoint'],
      },
      {
        key: 'scheduled_pickup_time',
        label: 'ETA Time',
        type: 'text',
        required: true,
        placeholder: '06:45',
        width: 'min-w-[105px]',
        aliases: ['scheduled_pickup_time', 'planned_arrival_time', 'eta', 'time', 'pickup_time'],
      },
      {
        key: 'latitude',
        label: 'Latitude',
        type: 'number',
        required: false,
        placeholder: '17.4485',
        width: 'min-w-[110px]',
        aliases: ['latitude', 'lat'],
      },
      {
        key: 'longitude',
        label: 'Longitude',
        type: 'number',
        required: false,
        placeholder: '78.3908',
        width: 'min-w-[110px]',
        aliases: ['longitude', 'lng', 'lon'],
      },
      {
        key: 'geofence_radius_meters',
        label: 'Radius (m)',
        type: 'number',
        required: false,
        placeholder: '100',
        width: 'min-w-[95px]',
        aliases: ['geofence_radius_meters', 'radius', 'geofence'],
      },
    ],
    sampleRows: [
      {
        route_code: 'RT-01',
        route_name: 'North Corridor Express',
        session_type: 'MORNING',
        stop_sequence: '1',
        stop_name: 'East Gate Main Road',
        scheduled_pickup_time: '06:45',
        latitude: '17.4560',
        longitude: '78.3740',
        geofence_radius_meters: '100',
      },
      {
        route_code: 'RT-01',
        route_name: 'North Corridor Express',
        session_type: 'MORNING',
        stop_sequence: '2',
        stop_name: 'Greenwood Heights Gate 2',
        scheduled_pickup_time: '07:00',
        latitude: '17.4520',
        longitude: '78.3820',
        geofence_radius_meters: '100',
      },
      {
        route_code: 'RT-01',
        route_name: 'North Corridor Express',
        session_type: 'MORNING',
        stop_sequence: '3',
        stop_name: 'Metro Pillar 140',
        scheduled_pickup_time: '07:15',
        latitude: '17.4495',
        longitude: '78.3875',
        geofence_radius_meters: '125',
      },
      {
        route_code: 'RT-01',
        route_name: 'North Corridor Express',
        session_type: 'MORNING',
        stop_sequence: '4',
        stop_name: 'Campus Main Terminal',
        scheduled_pickup_time: '07:40',
        latitude: '17.4485',
        longitude: '78.3908',
        geofence_radius_meters: '150',
      },
    ],
  },
  assignments: {
    type: 'assignments',
    label: '5. Route Assignments',
    shortLabel: 'Assignments',
    description: 'Bulk-map enrolled students to morning pickup and afternoon drop routes & stops.',
    filename: 'schoolride_student_assignments',
    columns: [
      {
        key: 'admission_number',
        label: 'Admission No.',
        type: 'text',
        required: true,
        placeholder: 'SCH-2026-101',
        width: 'min-w-[140px]',
        aliases: ['admission_number', 'admission_no', 'student_id'],
      },
      {
        key: 'morning_route_name',
        label: 'Morning Route',
        type: 'text',
        required: false,
        placeholder: 'North Corridor Express',
        width: 'min-w-[180px]',
        aliases: ['morning_route_name', 'morning_route', 'pickup_route'],
      },
      {
        key: 'morning_stop_name',
        label: 'Morning Stop',
        type: 'text',
        required: false,
        placeholder: 'East Gate Main Road',
        width: 'min-w-[180px]',
        aliases: ['morning_stop_name', 'morning_stop', 'pickup_stop'],
      },
      {
        key: 'afternoon_route_name',
        label: 'Afternoon Route',
        type: 'text',
        required: false,
        placeholder: 'North Corridor Express',
        width: 'min-w-[180px]',
        aliases: ['afternoon_route_name', 'afternoon_route', 'drop_route'],
      },
      {
        key: 'afternoon_stop_name',
        label: 'Afternoon Stop',
        type: 'text',
        required: false,
        placeholder: 'East Gate Main Road',
        width: 'min-w-[180px]',
        aliases: ['afternoon_stop_name', 'afternoon_stop', 'drop_stop'],
      },
    ],
    sampleRows: [
      {
        admission_number: 'SCH-2026-101',
        morning_route_name: 'North Corridor Express',
        morning_stop_name: 'East Gate Main Road',
        afternoon_route_name: 'North Corridor Express',
        afternoon_stop_name: 'East Gate Main Road',
      },
      {
        admission_number: 'SCH-2026-102',
        morning_route_name: 'North Corridor Express',
        morning_stop_name: 'Greenwood Heights Gate 2',
        afternoon_route_name: 'North Corridor Express',
        afternoon_stop_name: 'Greenwood Heights Gate 2',
      },
    ],
  },
  custody: {
    type: 'custody',
    label: '6. Custody & Handover PINs',
    shortLabel: 'Custody PINs',
    description: 'Manage parent-authorized delegate pickup permissions & 4-digit Attendant handover PINs.',
    filename: 'schoolride_custody_handovers',
    columns: [
      {
        key: 'admission_number',
        label: 'Admission No.',
        type: 'text',
        required: true,
        placeholder: 'DPS-2024-0103',
        width: 'min-w-[140px]',
        aliases: ['admission_number', 'admission_no', 'student_id'],
      },
      {
        key: 'recipient_name',
        label: 'Authorized Delegate',
        type: 'text',
        required: true,
        placeholder: 'Meena Sharma (Aunt)',
        width: 'min-w-[180px]',
        aliases: ['recipient_name', 'delegate_name', 'authorized_person', 'guardian_name', 'name'],
      },
      {
        key: 'recipient_phone',
        label: 'Delegate Mobile',
        type: 'text',
        required: true,
        placeholder: '+919876509988',
        width: 'min-w-[150px]',
        aliases: ['recipient_phone', 'delegate_phone', 'phone', 'mobile'],
      },
      {
        key: 'relationship',
        label: 'Relationship',
        type: 'select',
        required: false,
        options: ['GUARDIAN', 'PARENT', 'GRANDPARENT', 'UNCLE_AUNT', 'OTHER'],
        width: 'min-w-[130px]',
        aliases: ['relationship', 'relation', 'role'],
      },
      {
        key: 'handover_pin',
        label: '4-Digit PIN',
        type: 'text',
        required: true,
        placeholder: '7829',
        width: 'min-w-[110px]',
        aliases: ['handover_pin', 'pin', 'pickup_pin', 'otp'],
      },
      {
        key: 'authorized_date',
        label: 'Authorized Date',
        type: 'date',
        required: false,
        placeholder: '2026-12-13',
        width: 'min-w-[140px]',
        aliases: ['authorized_date', 'valid_date', 'date'],
      },
    ],
    sampleRows: [
      {
        admission_number: 'DPS-2024-0103',
        recipient_name: 'Meena Sharma',
        recipient_phone: '+919876509988',
        relationship: 'UNCLE_AUNT',
        handover_pin: '7829',
        authorized_date: '2026-12-13',
      },
      {
        admission_number: 'SCH-2026-101',
        recipient_name: 'Sunil Patel',
        recipient_phone: '+919876501111',
        relationship: 'PARENT',
        handover_pin: '4512',
        authorized_date: '2026-12-13',
      },
    ],
  },
};

export function createEmptyRow(sheetType: SheetType): Record<string, string> {
  const def = SHEET_DEFINITIONS[sheetType];
  const row: Record<string, string> = {};
  def.columns.forEach((col) => {
    if (col.type === 'select' && col.options && col.options.length > 0) {
      row[col.key] = col.options[0];
    } else if (col.key === 'geofence_radius_meters') {
      row[col.key] = '100';
    } else if (col.key === 'section') {
      row[col.key] = 'A';
    } else {
      row[col.key] = '';
    }
  });
  return row;
}

export function normalizeIndianPhone(input: string): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  const digitsOnly = trimmed.replace(/[\s\-()]/g, '');
  if (/^[6-9]\d{9}$/.test(digitsOnly)) {
    return `+91${digitsOnly}`;
  }
  if (/^91[6-9]\d{9}$/.test(digitsOnly)) {
    return `+${digitsOnly}`;
  }
  if (/^\+91[6-9]\d{9}$/.test(digitsOnly)) {
    return digitsOnly;
  }
  return trimmed;
}

export function normalizeTimeString(input: string): string {
  const raw = (input || '').trim();
  if (!raw) return '';
  const ampmMatch = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    let hour = parseInt(ampmMatch[1], 10);
    const minute = ampmMatch[2];
    const period = ampmMatch[3].toUpperCase();
    if (period === 'PM' && hour < 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${minute}`;
  }
  const hhmmMatch = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (hhmmMatch) {
    const hour = Math.min(23, Math.max(0, parseInt(hhmmMatch[1], 10)));
    return `${String(hour).padStart(2, '0')}:${hhmmMatch[2]}`;
  }
  return raw;
}

export function normalizeVehicleType(input: string): 'BUS' | 'MINIBUS' | 'VAN' | 'AUTO' {
  const upper = (input || 'BUS').trim().toUpperCase();
  if (upper === 'AUTO_RICKSHAW' || upper === 'AUTO') return 'AUTO';
  if (upper === 'MINIBUS' || upper === 'MINI_BUS' || upper === 'MINI BUS') return 'MINIBUS';
  if (upper === 'VAN') return 'VAN';
  return 'BUS';
}

function normalizeHeaderKey(header: string): string {
  return header.trim().toLowerCase().replace(/[\s\-.]+/g, '_');
}

export function normalizeRawRows(
  sheetType: SheetType,
  rawRows: Record<string, unknown>[]
): Record<string, string>[] {
  const def = SHEET_DEFINITIONS[sheetType];
  const aliasToKey = new Map<string, string>();
  def.columns.forEach((col) => {
    aliasToKey.set(normalizeHeaderKey(col.key), col.key);
    col.aliases.forEach((alias) => aliasToKey.set(normalizeHeaderKey(alias), col.key));
  });

  return rawRows
    .map((raw) => {
      const normalized: Record<string, string> = {};
      def.columns.forEach((col) => {
        normalized[col.key] = '';
      });

      Object.entries(raw || {}).forEach(([k, v]) => {
        const mappedKey = aliasToKey.get(normalizeHeaderKey(k));
        if (mappedKey) {
          normalized[mappedKey] = v === null || v === undefined ? '' : String(v).trim();
        }
      });

      // Apply sensible per-sheet defaults and canonical formatting
      if (sheetType === 'students') {
        normalized.admission_number = normalized.admission_number.toUpperCase();
        normalized.section = (normalized.section || 'A').toUpperCase();
        normalized.guardian_phone = normalizeIndianPhone(normalized.guardian_phone);
        if (normalized.registration_token) {
          normalized.registration_token = normalized.registration_token.toUpperCase();
        } else if (normalized.admission_number || normalized.first_name) {
          normalized.registration_token = buildRegistrationToken(
            normalized.admission_number,
            normalized.first_name
          );
        }
      } else if (sheetType === 'fleet') {
        normalized.plate_number = normalized.plate_number.toUpperCase().replace(/\s+/g, '-');
        normalized.vehicle_type = normalizeVehicleType(normalized.vehicle_type || 'BUS');
        if (!normalized.ownership_model) normalized.ownership_model = 'CAPTIVE';
        else normalized.ownership_model = normalized.ownership_model.toUpperCase();
      } else if (sheetType === 'drivers') {
        normalized.phone_number = normalizeIndianPhone(normalized.phone_number);
        const r = (normalized.role || 'DRIVER').toUpperCase();
        normalized.role = r.includes('ATTEND') ? 'ATTENDANT' : 'DRIVER';
        normalized.license_number = normalized.license_number.toUpperCase();
        normalized.employee_id = normalized.employee_id.toUpperCase();
      } else if (sheetType === 'routes') {
        normalized.route_code = normalized.route_code.toUpperCase();
        const s = (normalized.session_type || 'MORNING').toUpperCase();
        normalized.session_type = s.includes('AFTER') || s.includes('DROP') ? 'AFTERNOON' : 'MORNING';
        normalized.scheduled_pickup_time = normalizeTimeString(normalized.scheduled_pickup_time || '07:30');
        if (!normalized.geofence_radius_meters) normalized.geofence_radius_meters = '100';
      } else if (sheetType === 'assignments') {
        normalized.admission_number = normalized.admission_number.toUpperCase();
      } else if (sheetType === 'custody') {
        normalized.admission_number = normalized.admission_number.toUpperCase();
        normalized.recipient_phone = normalizeIndianPhone(normalized.recipient_phone);
        normalized.relationship = (normalized.relationship || 'GUARDIAN').toUpperCase();
        normalized.handover_pin = normalized.handover_pin.replace(/\D/g, '').slice(0, 4);
        if (!normalized.authorized_date) {
          normalized.authorized_date = new Date().toISOString().split('T')[0];
        }
      }

      return normalized;
    })
    .filter((row) => Object.values(row).some((val) => val.trim() !== ''));
}

export function validateSheetRows(
  sheetType: SheetType,
  rows: Record<string, string>[]
): ValidatedSheetResult {
  const normalizedRows = normalizeRawRows(sheetType, rows);
  const cellErrors: Record<number, Record<string, string>> = {};
  const rowErrors: { rowIndex: number; rowNumber: number; field: string; message: string }[] = [];
  const validRows: Record<string, string>[] = [];

  const seenAdmissions = new Set<string>();
  const seenPlates = new Set<string>();
  const seenStaffPhones = new Set<string>();
  const seenRouteStops = new Set<string>();

  const setErr = (rowIndex: number, field: string, message: string) => {
    if (!cellErrors[rowIndex]) cellErrors[rowIndex] = {};
    if (!cellErrors[rowIndex][field]) {
      cellErrors[rowIndex][field] = message;
      rowErrors.push({ rowIndex, rowNumber: rowIndex + 1, field, message });
    }
  };

  normalizedRows.forEach((row, idx) => {
    if (sheetType === 'students') {
      if (!row.admission_number) {
        setErr(idx, 'admission_number', 'Admission number is required');
      } else if (seenAdmissions.has(row.admission_number)) {
        setErr(idx, 'admission_number', `Duplicate admission number (${row.admission_number})`);
      } else {
        seenAdmissions.add(row.admission_number);
      }

      if (!row.first_name) {
        setErr(idx, 'first_name', 'First name is required');
      }
      if (!row.grade) {
        setErr(idx, 'grade', 'Grade / Class is required');
      }
      if (!row.guardian_phone) {
        setErr(idx, 'guardian_phone', 'Guardian phone is required');
      } else if (!/^\+91[6-9]\d{9}$/.test(row.guardian_phone)) {
        setErr(idx, 'guardian_phone', 'Must be a valid 10-digit Indian mobile (+91XXXXXXXXXX)');
      }
    } else if (sheetType === 'fleet') {
      if (!row.plate_number) {
        setErr(idx, 'plate_number', 'Plate number is required');
      } else if (seenPlates.has(row.plate_number)) {
        setErr(idx, 'plate_number', `Duplicate plate (${row.plate_number})`);
      } else {
        seenPlates.add(row.plate_number);
      }

      const cap = parseInt(row.passenger_capacity, 10);
      if (isNaN(cap) || cap <= 0 || cap > 100) {
        setErr(idx, 'passenger_capacity', 'Capacity must be between 1 and 100');
      }

      if (!row.fc_expiry_date || isNaN(Date.parse(row.fc_expiry_date))) {
        setErr(idx, 'fc_expiry_date', 'Valid FC expiry date (YYYY-MM-DD) required');
      }
      if (row.insurance_expiry_date && isNaN(Date.parse(row.insurance_expiry_date))) {
        setErr(idx, 'insurance_expiry_date', 'Invalid date format (use YYYY-MM-DD)');
      }
    } else if (sheetType === 'drivers') {
      if (!row.full_name) {
        setErr(idx, 'full_name', 'Full name is required');
      }
      if (!row.phone_number) {
        setErr(idx, 'phone_number', 'Mobile number is required');
      } else if (!/^\+91[6-9]\d{9}$/.test(row.phone_number)) {
        setErr(idx, 'phone_number', 'Must be valid Indian mobile (+91XXXXXXXXXX)');
      } else if (seenStaffPhones.has(row.phone_number)) {
        setErr(idx, 'phone_number', `Duplicate phone (${row.phone_number})`);
      } else {
        seenStaffPhones.add(row.phone_number);
      }

      if (row.role === 'DRIVER' && !row.license_number) {
        setErr(idx, 'license_number', 'Commercial DL number required for Drivers');
      }
      if (row.default_shift_pin && !/^\d{4}$/.test(row.default_shift_pin)) {
        setErr(idx, 'default_shift_pin', 'Shift PIN must be exactly 4 digits');
      }
    } else if (sheetType === 'routes') {
      if (!row.route_code) {
        setErr(idx, 'route_code', 'Route code is required');
      }
      if (!row.route_name) {
        setErr(idx, 'route_name', 'Route name is required');
      }
      const seq = parseInt(row.stop_sequence, 10);
      if (isNaN(seq) || seq <= 0) {
        setErr(idx, 'stop_sequence', 'Positive stop sequence # required');
      } else if (row.route_code) {
        const key = `${row.route_code}::${row.session_type}::${seq}`;
        if (seenRouteStops.has(key)) {
          setErr(idx, 'stop_sequence', `Duplicate sequence #${seq} on ${row.route_code}`);
        } else {
          seenRouteStops.add(key);
        }
      }
      if (!row.stop_name) {
        setErr(idx, 'stop_name', 'Stop name is required');
      }
      if (!/^\d{2}:\d{2}$/.test(row.scheduled_pickup_time)) {
        setErr(idx, 'scheduled_pickup_time', 'Use HH:MM time (e.g. 07:15)');
      }
      if (row.latitude && (isNaN(Number(row.latitude)) || Math.abs(Number(row.latitude)) > 90)) {
        setErr(idx, 'latitude', 'Invalid latitude (-90 to 90)');
      }
      if (row.longitude && (isNaN(Number(row.longitude)) || Math.abs(Number(row.longitude)) > 180)) {
        setErr(idx, 'longitude', 'Invalid longitude (-180 to 180)');
      }
    } else if (sheetType === 'assignments') {
      if (!row.admission_number) {
        setErr(idx, 'admission_number', 'Admission number is required');
      } else if (seenAdmissions.has(row.admission_number)) {
        setErr(idx, 'admission_number', `Duplicate admission (${row.admission_number})`);
      } else {
        seenAdmissions.add(row.admission_number);
      }
      if (!row.morning_route_name && !row.afternoon_route_name) {
        setErr(idx, 'morning_route_name', 'Specify at least a morning or afternoon route');
      }
    } else if (sheetType === 'custody') {
      if (!row.admission_number) {
        setErr(idx, 'admission_number', 'Admission number is required');
      }
      if (!row.recipient_name) {
        setErr(idx, 'recipient_name', 'Authorized delegate name is required');
      }
      if (!row.recipient_phone) {
        setErr(idx, 'recipient_phone', 'Delegate mobile is required');
      } else if (!/^\+91[6-9]\d{9}$/.test(row.recipient_phone)) {
        setErr(idx, 'recipient_phone', 'Must be a valid 10-digit Indian mobile (+91XXXXXXXXXX)');
      }
      if (!/^\d{4}$/.test(row.handover_pin)) {
        setErr(idx, 'handover_pin', 'Handover PIN must be 4 digits (e.g. 7829)');
      }
      if (row.authorized_date && isNaN(Date.parse(row.authorized_date))) {
        setErr(idx, 'authorized_date', 'Invalid date format (use YYYY-MM-DD)');
      }
    }

    if (!cellErrors[idx] || Object.keys(cellErrors[idx]).length === 0) {
      validRows.push(row);
    }
  });

  const invalidCount = Object.keys(cellErrors).length;
  return {
    total: normalizedRows.length,
    validCount: validRows.length,
    invalidCount,
    validRows,
    normalizedRows,
    cellErrors,
    rowErrors,
  };
}

export interface ParsedWorkbookData {
  sheetNames: string[];
  activeSheetName: string;
  rowsBySheet: Record<string, Record<string, unknown>[]>;
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedWorkbookData> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const rowsBySheet: Record<string, Record<string, unknown>[]> = {};
    workbook.SheetNames.forEach((name) => {
      const sheet = workbook.Sheets[name];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: '',
        raw: false,
      });
      rowsBySheet[name] = json;
    });
    const firstSheet = workbook.SheetNames[0] || 'Sheet1';
    return {
      sheetNames: workbook.SheetNames,
      activeSheetName: firstSheet,
      rowsBySheet,
    };
  }

  // CSV / TSV fallback via PapaParse
  const text = await file.text();
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
  });

  return {
    sheetNames: ['CSV'],
    activeSheetName: 'CSV',
    rowsBySheet: { CSV: parsed.data || [] },
  };
}

export function parseClipboardGrid(
  text: string,
  sheetType: SheetType
): Record<string, string>[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const parsed = Papa.parse<string[]>(trimmed, {
    header: false,
    skipEmptyLines: true,
    delimiter: trimmed.includes('\t') ? '\t' : ',',
  });

  const matrix = parsed.data || [];
  if (matrix.length === 0) return [];

  const def = SHEET_DEFINITIONS[sheetType];
  const firstRow = matrix[0].map((c) => normalizeHeaderKey(String(c || '')));
  const knownAliases = new Set<string>();
  def.columns.forEach((col) => {
    knownAliases.add(normalizeHeaderKey(col.key));
    col.aliases.forEach((a) => knownAliases.add(normalizeHeaderKey(a)));
  });

  const hasHeader = firstRow.some((cell) => knownAliases.has(cell));
  if (hasHeader && matrix.length > 1) {
    const headers = matrix[0].map((h) => String(h || '').trim());
    const objRows = matrix.slice(1).map((cols) => {
      const obj: Record<string, unknown> = {};
      headers.forEach((h, i) => {
        obj[h] = cols[i] ?? '';
      });
      return obj;
    });
    return normalizeRawRows(sheetType, objRows);
  }

  // No header row: map positionally to sheet columns
  const positionalRows = matrix.map((cols) => {
    const obj: Record<string, unknown> = {};
    def.columns.forEach((col, i) => {
      obj[col.key] = cols[i] ?? '';
    });
    return obj;
  });
  return normalizeRawRows(sheetType, positionalRows);
}

export function buildCsvString(sheetType: SheetType, rows: Record<string, string>[]): string {
  const def = SHEET_DEFINITIONS[sheetType];
  const headers = def.columns.map((c) => c.key);
  const data = rows.map((r) => headers.map((h) => r[h] ?? ''));
  return Papa.unparse({ fields: headers, data });
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerXlsxDownload(
  filename: string,
  sheetName: string,
  sheetType: SheetType,
  rows: Record<string, string>[]
): void {
  if (typeof window === 'undefined') return;
  const def = SHEET_DEFINITIONS[sheetType];
  const headers = def.columns.map((c) => c.key);
  const orderedRows = rows.map((r) => {
    const item: Record<string, string> = {};
    headers.forEach((h) => {
      item[h] = r[h] ?? '';
    });
    return item;
  });
  const worksheet = XLSX.utils.json_to_sheet(orderedRows, { header: headers });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}
