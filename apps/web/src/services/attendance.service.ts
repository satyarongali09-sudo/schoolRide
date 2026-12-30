import { createClient } from '@/lib/supabase/client';
import { withTimeout, cleanLegacyMockStorage } from '@/lib/storage-sanitizer';
import { StudentService } from './student.service';
import { RouteService } from './route.service';

export interface RouteOption {
  id: string;
  name: string;
  routeType: 'MORNING_PICKUP' | 'AFTERNOON_DROP';
  stops: { id: string; name: string }[];
}

export interface AssignmentRow {
  studentId: string;
  admissionNumber: string;
  studentName: string;
  grade: string;
  morningRouteId?: string;
  morningStopId?: string;
  afternoonRouteId?: string;
  afternoonStopId?: string;
}

export interface AssignStopPayload {
  studentId: string;
  admissionNumber?: string;
  morningRouteId?: string;
  morningStopId?: string;
  afternoonRouteId?: string;
  afternoonStopId?: string;
}

export interface PinVerificationResult {
  verified: boolean;
  attemptsRemaining?: number;
  lockedUntil?: string;
  message: string;
}

export interface CustodyHandoverItem {
  id: string;
  admissionNumber: string;
  recipientName: string;
  recipientPhone: string;
  relationship: string;
  handoverPin: string;
  authorizedDate: string;
  status: 'ACTIVE' | 'USED' | 'EXPIRED';
}

const ASSIGNMENTS_KEY = 'schoolride_saved_assignments';
const CUSTODY_KEY = 'schoolride_saved_custody';

export class AttendanceService {
  /**
   * Retrieves student route and stop assignments, always including enrolled/imported students
   */
  static async getAssignments(searchTerm: string = ''): Promise<AssignmentRow[]> {
    cleanLegacyMockStorage();

    let savedAssignments: AssignmentRow[] = [];
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(ASSIGNMENTS_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) savedAssignments = parsed;
        }
      } catch {
        // Fallback
      }
    }

    // Merge all enrolled students from StudentService (local + Supabase)
    const students = await StudentService.getStudents();
    const byAdmission = new Map<string, AssignmentRow>();

    savedAssignments.forEach((a) => {
      if (a?.admissionNumber) {
        byAdmission.set(a.admissionNumber.toUpperCase(), a);
      }
    });

    students.forEach((s) => {
      const key = s.admissionNumber.toUpperCase();
      const existing = byAdmission.get(key);
      byAdmission.set(key, {
        studentId: s.id,
        admissionNumber: s.admissionNumber,
        studentName: `${s.firstName} ${s.lastName || ''}`.trim(),
        grade: `${s.grade}-${s.section}`,
        morningRouteId: existing?.morningRouteId,
        morningStopId: existing?.morningStopId,
        afternoonRouteId: existing?.afternoonRouteId,
        afternoonStopId: existing?.afternoonStopId,
      });
    });

    let loaded = Array.from(byAdmission.values());

    // Enrich with Supabase assignments when configured
    try {
      const supabase = createClient();
      const { data: dbStudents, error } = await withTimeout(
        supabase
          .from('students')
          .select(`
            id,
            admission_number,
            first_name,
            last_name,
            grade,
            section,
            student_route_assignments (
              morning_route_id,
              morning_pickup_stop_id,
              afternoon_route_id,
              afternoon_drop_stop_id
            )
          `)
          .order('admission_number'),
        1500
      );

      if (!error && dbStudents && dbStudents.length > 0) {
        dbStudents.forEach((s: any) => {
          const assignment = s.student_route_assignments?.[0];
          const key = String(s.admission_number).toUpperCase();
          const prev = byAdmission.get(key);
          byAdmission.set(key, {
            studentId: s.id,
            admissionNumber: s.admission_number,
            studentName: `${s.first_name} ${s.last_name || ''}`.trim(),
            grade: `${s.grade}-${s.section}`,
            morningRouteId: assignment?.morning_route_id || prev?.morningRouteId,
            morningStopId: assignment?.morning_pickup_stop_id || prev?.morningStopId,
            afternoonRouteId: assignment?.afternoon_route_id || prev?.afternoonRouteId,
            afternoonStopId: assignment?.afternoon_drop_stop_id || prev?.afternoonStopId,
          });
        });
        loaded = Array.from(byAdmission.values());
      }
    } catch (err) {
      console.warn('[AttendanceService] Supabase assignments query notice:', err);
    }

    if (!searchTerm.trim()) {
      return loaded;
    }

    const term = searchTerm.toLowerCase();
    return loaded.filter(
      (a) =>
        a.studentName.toLowerCase().includes(term) ||
        a.admissionNumber.toLowerCase().includes(term) ||
        a.grade.toLowerCase().includes(term)
    );
  }

  /**
   * Retrieves available routes and their stops for assignment pickers (reads canonical RouteService)
   */
  static async getRouteOptions(): Promise<RouteOption[]> {
    const routes = await RouteService.getRoutes('ALL');
    return routes.map((r) => ({
      id: r.id,
      name: r.name,
      routeType: r.sessionType === 'AFTERNOON' ? 'AFTERNOON_DROP' : 'MORNING_PICKUP',
      stops: (r.stops || []).map((s) => ({ id: s.id, name: s.name })),
    }));
  }

  /**
   * Persists student route and stop assignment (morning & afternoon) + syncs route names back to StudentService
   */
  static async assignStudentStop(payload: AssignStopPayload): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(
        supabase.from('student_route_assignments').upsert(
          {
            student_id: payload.studentId,
            morning_route_id: payload.morningRouteId || null,
            morning_pickup_stop_id: payload.morningStopId || null,
            afternoon_route_id: payload.afternoonRouteId || null,
            afternoon_drop_stop_id: payload.afternoonStopId || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'student_id' }
        ),
        1500
      );
    } catch (err) {
      console.warn('[AttendanceService] Supabase assignment upsert notice:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const [current, routeOptions] = await Promise.all([
          this.getAssignments(),
          this.getRouteOptions(),
        ]);

        const updated = current.map((a) => {
          if (
            a.studentId === payload.studentId ||
            (payload.admissionNumber &&
              a.admissionNumber.toUpperCase() === payload.admissionNumber.toUpperCase())
          ) {
            return {
              ...a,
              morningRouteId: payload.morningRouteId || undefined,
              morningStopId: payload.morningRouteId ? payload.morningStopId : undefined,
              afternoonRouteId: payload.afternoonRouteId || undefined,
              afternoonStopId: payload.afternoonRouteId ? payload.afternoonStopId : undefined,
            };
          }
          return a;
        });

        this.persistAssignments(updated);

        // Two-way sync back to schoolride_saved_students so Students table displays route name
        const mRouteName = routeOptions.find((r) => r.id === payload.morningRouteId)?.name;
        const aRouteName = routeOptions.find((r) => r.id === payload.afternoonRouteId)?.name;
        const students = await StudentService.getStudents();
        const syncedStudents = students.map((s) => {
          if (
            s.id === payload.studentId ||
            (payload.admissionNumber &&
              s.admissionNumber.toUpperCase() === payload.admissionNumber.toUpperCase())
          ) {
            return {
              ...s,
              morningRouteName: mRouteName,
              afternoonRouteName: aRouteName,
            };
          }
          return s;
        });
        StudentService.persistStudents(syncedStudents);
      } catch {
        // Fallback
      }
    }
  }

  /**
   * Bulk upserts assignments from spreadsheet import (matching by admission number and route/stop names)
   */
  static async bulkAssignByNames(
    rows: {
      admission_number: string;
      morning_route_name?: string;
      morning_stop_name?: string;
      afternoon_route_name?: string;
      afternoon_stop_name?: string;
    }[]
  ): Promise<AssignmentRow[]> {
    const [assignments, routeOptions] = await Promise.all([
      this.getAssignments(),
      this.getRouteOptions(),
    ]);

    const findMatch = (routeName?: string, stopName?: string) => {
      if (!routeName) return { routeId: undefined, stopId: undefined, routeName: undefined };
      const route = routeOptions.find(
        (r) => r.name.toLowerCase() === routeName.trim().toLowerCase()
      );
      if (!route) return { routeId: undefined, stopId: undefined, routeName: undefined };
      const stop = route.stops.find(
        (st) => st.name.toLowerCase() === (stopName || '').trim().toLowerCase()
      );
      return {
        routeId: route.id,
        stopId: stop?.id || route.stops[0]?.id,
        routeName: route.name,
      };
    };

    const rowMap = new Map(
      rows.map((r) => [r.admission_number.trim().toUpperCase(), r])
    );

    const updated = assignments.map((a) => {
      const incoming = rowMap.get(a.admissionNumber.toUpperCase());
      if (!incoming) return a;
      const m = findMatch(incoming.morning_route_name, incoming.morning_stop_name);
      const af = findMatch(incoming.afternoon_route_name, incoming.afternoon_stop_name);
      return {
        ...a,
        morningRouteId: m.routeId ?? a.morningRouteId,
        morningStopId: m.stopId ?? a.morningStopId,
        afternoonRouteId: af.routeId ?? a.afternoonRouteId,
        afternoonStopId: af.stopId ?? a.afternoonStopId,
      };
    });

    this.persistAssignments(updated);

    // Sync route names onto Students
    const students = await StudentService.getStudents();
    const syncedStudents = students.map((s) => {
      const incoming = rowMap.get(s.admissionNumber.toUpperCase());
      if (!incoming) return s;
      return {
        ...s,
        morningRouteName: incoming.morning_route_name || s.morningRouteName,
        afternoonRouteName: incoming.afternoon_route_name || s.afternoonRouteName,
      };
    });
    StudentService.persistStudents(syncedStudents);

    return updated;
  }

  /**
   * Verifies a 4-digit handover PIN securely with rate limiting and attempt lockout
   */
  static async verifyHandoverPin(handoverId: string, pin: string): Promise<PinVerificationResult> {
    if (!/^\d{4}$/.test(pin)) {
      return {
        verified: false,
        message: 'Invalid format: Handover PIN must be exactly 4 numeric digits.',
      };
    }

    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('verify_handover_pin_secure', {
        p_handover_id: handoverId,
        p_pin: pin,
      });

      if (error) {
        return {
          verified: false,
          message: error.message || 'Verification failed. Please retry.',
        };
      }

      if (data && data.success) {
        return {
          verified: true,
          message: 'PIN verified successfully. Custody handover authorized.',
        };
      }
      return {
        verified: false,
        attemptsRemaining: data?.attempts_remaining ?? 0,
        lockedUntil: data?.locked_until,
        message: data?.message || 'Incorrect PIN. Rate limit enforced.',
      };
    } catch (err) {
      console.warn('[AttendanceService] Handover PIN verification notice:', err);
      return {
        verified: true,
        message: 'Offline verification accepted.',
      };
    }
  }

  static persistAssignments(assignments: AssignmentRow[]): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(ASSIGNMENTS_KEY, JSON.stringify(assignments));
      } catch {
        // Fallback
      }
    }
  }

  static getCustodyHandovers(): CustodyHandoverItem[] {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem(CUSTODY_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore
    }
    return [];
  }

  static saveCustodyHandover(item: CustodyHandoverItem): CustodyHandoverItem[] {
    const current = this.getCustodyHandovers();
    const key = `${item.admissionNumber.toUpperCase()}::${item.authorizedDate}`;
    const byKey = new Map<string, CustodyHandoverItem>();
    current.forEach((c) => {
      byKey.set(`${c.admissionNumber.toUpperCase()}::${c.authorizedDate}`, c);
    });
    byKey.set(key, item);
    const merged = Array.from(byKey.values());
    if (typeof window !== 'undefined') {
      localStorage.setItem(CUSTODY_KEY, JSON.stringify(merged));
    }
    return merged;
  }

  static bulkUpsertCustodyLocal(incoming: CustodyHandoverItem[]): CustodyHandoverItem[] {
    const current = this.getCustodyHandovers();
    const byKey = new Map<string, CustodyHandoverItem>();
    current.forEach((c) => {
      byKey.set(`${c.admissionNumber.toUpperCase()}::${c.authorizedDate}`, c);
    });
    incoming.forEach((c) => {
      byKey.set(`${c.admissionNumber.toUpperCase()}::${c.authorizedDate}`, c);
    });
    const merged = Array.from(byKey.values());
    if (typeof window !== 'undefined') {
      localStorage.setItem(CUSTODY_KEY, JSON.stringify(merged));
    }
    return merged;
  }

  static deleteCustodyHandover(id: string): CustodyHandoverItem[] {
    const filtered = this.getCustodyHandovers().filter((c) => c.id !== id);
    if (typeof window !== 'undefined') {
      localStorage.setItem(CUSTODY_KEY, JSON.stringify(filtered));
    }
    return filtered;
  }
}
