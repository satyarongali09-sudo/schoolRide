/**
 * Utilities for clean First-Time View state, fast offline fallback, and resilient network timeouts
 */

const SANITIZER_FLAG_KEY = 'schoolride_sanitizer_v2_done';
let supabaseCircuitOpenUntil = 0;

export function isSupabaseCircuitOpen(): boolean {
  return Date.now() < supabaseCircuitOpenUntil;
}

export function cleanLegacyMockStorage() {
  if (typeof window === 'undefined') return;

  // Migrate any legacy pre-rebrand campus name in localStorage
  try {
    const existingOrg = localStorage.getItem('schoolride_org_name');
    if (existingOrg && /transora/i.test(existingOrg)) {
      localStorage.setItem('schoolride_org_name', existingOrg.replace(/transora/gi, 'SchoolRide'));
    }
  } catch {
    // Ignore storage read/write error
  }

  // Run only once per browser to strip pre-v2 hardcoded seed fixtures without
  // deleting valid records imported later from CSV/XLSX templates.
  try {
    if (localStorage.getItem(SANITIZER_FLAG_KEY) === 'true') {
      return;
    }

    const MOCK_STUDENTS = ['DPS-2026-001', 'DPS-2026-002', 'DPS-2026-003', 'DPS-2026-004', 'DPS-2026-005'];
    const MOCK_PLATES = ['TS09UA0001', 'TS09UA0002', 'TS09UA0003', 'TS09UA1004', 'TS09UB4501'];
    const MOCK_ROUTES = ['r-1', 'r-2', 'r-3', 'r-4'];

    const savedStudents = localStorage.getItem('schoolride_saved_students');
    if (savedStudents) {
      const parsed = JSON.parse(savedStudents);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((s: any) => !MOCK_STUDENTS.includes(s.admissionNumber));
        if (cleaned.length !== parsed.length) {
          localStorage.setItem('schoolride_saved_students', JSON.stringify(cleaned));
        }
      }
    }

    const savedFleet = localStorage.getItem('schoolride_saved_fleet');
    if (savedFleet) {
      const parsed = JSON.parse(savedFleet);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          (v: any) => !MOCK_PLATES.includes(v.plateNumber) && v.schoolName !== 'DPS — Madhapur Main'
        );
        if (cleaned.length !== parsed.length) {
          localStorage.setItem('schoolride_saved_fleet', JSON.stringify(cleaned));
        }
      }
    }

    const savedDrivers = localStorage.getItem('schoolride_saved_drivers');
    if (savedDrivers) {
      const parsed = JSON.parse(savedDrivers);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          (d: any) => !['Srinivas Rao', 'Mohammed Ali'].includes(d.fullName) && !String(d.id || '').startsWith('mock-')
        );
        if (cleaned.length !== parsed.length) {
          localStorage.setItem('schoolride_saved_drivers', JSON.stringify(cleaned));
        }
      }
    }

    const savedRoutes = localStorage.getItem('schoolride_saved_routes');
    if (savedRoutes) {
      const parsed = JSON.parse(savedRoutes);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          (r: any) => !MOCK_ROUTES.includes(r.id) && !r.name?.includes('Jubilee Hills')
        );
        if (cleaned.length !== parsed.length) {
          localStorage.setItem('schoolride_saved_routes', JSON.stringify(cleaned));
        }
      }
    }

    const savedAssignments = localStorage.getItem('schoolride_saved_assignments');
    if (savedAssignments) {
      const parsed = JSON.parse(savedAssignments);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((a: any) => !['s-1', 's-2', 's-3', 's-4', 's-5'].includes(a.studentId));
        if (cleaned.length !== parsed.length) {
          localStorage.setItem('schoolride_saved_assignments', JSON.stringify(cleaned));
        }
      }
    }

    localStorage.setItem(SANITIZER_FLAG_KEY, 'true');
  } catch (err) {
    console.warn('[Storage Sanitizer] Notice:', err);
  }
}

export async function withTimeout<T>(promise: PromiseLike<T>, ms = 2000): Promise<T> {
  if (isSupabaseCircuitOpen()) {
    return Promise.reject(new Error('Supabase offline circuit-breaker active; using local campus cache.'));
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      Promise.resolve(promise),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          supabaseCircuitOpenUntil = Date.now() + 30_000;
          reject(new Error(`Database request timeout after ${ms}ms`));
        }, ms);
      }),
    ]);

    // Check Supabase-style { error } responses for network/DNS failures
    if (result && typeof result === 'object' && 'error' in (result as any)) {
      const errMsg = String((result as any).error?.message || '');
      if (errMsg.includes('Failed to fetch') || errMsg.includes('ERR_NAME_NOT_RESOLVED') || errMsg.includes('NetworkError')) {
        supabaseCircuitOpenUntil = Date.now() + 30_000;
      }
    }
    return result;
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg.includes('Failed to fetch') || msg.includes('timeout') || msg.includes('Network')) {
      supabaseCircuitOpenUntil = Date.now() + 30_000;
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
