import { createClient } from '@/lib/supabase/client';
import { withTimeout, cleanLegacyMockStorage } from '@/lib/storage-sanitizer';
import { buildRegistrationToken } from '@/lib/sheet-engine';

export interface StudentItem {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
  primaryGuardianName: string;
  primaryGuardianPhone: string;
  registrationToken?: string;
  morningRouteName?: string;
  afternoonRouteName?: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface EnrollStudentPayload {
  admissionNumber: string;
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
  guardianName: string;
  guardianPhone: string;
  registrationToken?: string;
}

const STORAGE_KEY = 'schoolride_saved_students';

export class StudentService {
  /**
   * Retrieves student roster with guardian relationships and route assignments
   */
  static async getStudents(): Promise<StudentItem[]> {
    cleanLegacyMockStorage();
    let loaded: StudentItem[] = [];

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) loaded = parsed;
        }
      } catch {
        // Fallback
      }
    }

    try {
      const supabase = createClient();
      const { data, error } = await withTimeout(
        supabase
          .from('students')
          .select(`
            id,
            admission_number,
            first_name,
            last_name,
            grade,
            section,
            status,
            student_guardians (
              is_primary,
              relationship_type,
              guardians (
                profiles (
                  full_name,
                  phone_number
                )
              )
            ),
            student_route_assignments (
              morning_route:morning_route_id (name),
              afternoon_route:afternoon_route_id (name)
            )
          `)
          .order('admission_number', { ascending: true }),
        1500
      );

      if (!error && data && data.length > 0) {
        const localByAdm = new Map(loaded.map((l) => [l.admissionNumber.toUpperCase(), l]));
        const dbStudents: StudentItem[] = data.map((s: any) => {
          const primaryLink =
            s.student_guardians?.find((g: any) => g.is_primary) || s.student_guardians?.[0];
          const profile = primaryLink?.guardians?.profiles;
          const assignment = s.student_route_assignments?.[0];
          const localMatch = localByAdm.get(String(s.admission_number).toUpperCase());

          return {
            id: s.id,
            admissionNumber: s.admission_number,
            firstName: s.first_name,
            lastName: s.last_name || '',
            grade: s.grade,
            section: s.section,
            primaryGuardianName:
              profile?.full_name || localMatch?.primaryGuardianName || 'Guardian Assigned',
            primaryGuardianPhone:
              profile?.phone_number || localMatch?.primaryGuardianPhone || '+919876500000',
            registrationToken:
              localMatch?.registrationToken ||
              buildRegistrationToken(s.admission_number, s.first_name),
            morningRouteName: assignment?.morning_route?.name || localMatch?.morningRouteName,
            afternoonRouteName: assignment?.afternoon_route?.name || localMatch?.afternoonRouteName,
            status: s.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
          };
        });

        const existingAdmissions = new Set(dbStudents.map((d) => d.admissionNumber.toUpperCase()));
        const uniqueLocal = loaded.filter(
          (l) => !existingAdmissions.has(l.admissionNumber.toUpperCase())
        );
        loaded = [...dbStudents, ...uniqueLocal];
      }
    } catch (err) {
      console.warn('[StudentService] Query notice:', err);
    }

    return loaded;
  }

  /**
   * Enrolls a student manually with primary guardian linkage
   */
  static async enrollStudent(payload: EnrollStudentPayload): Promise<StudentItem> {
    const cleanAdmission = payload.admissionNumber.trim().toUpperCase();
    if (!cleanAdmission || !payload.firstName.trim()) {
      throw new Error('Admission number and student first name are required.');
    }

    const registrationToken =
      (payload.registrationToken || '').trim().toUpperCase() ||
      buildRegistrationToken(cleanAdmission, payload.firstName.trim());

    const newStudent: StudentItem = {
      id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      admissionNumber: cleanAdmission,
      firstName: payload.firstName.trim(),
      lastName: payload.lastName.trim(),
      grade: payload.grade,
      section: (payload.section || 'A').toUpperCase(),
      primaryGuardianName: payload.guardianName.trim() || 'Parent / Guardian',
      primaryGuardianPhone: payload.guardianPhone.trim() || '+91',
      registrationToken,
      status: 'ACTIVE',
    };

    try {
      const supabase = createClient();
      const { data: schools } = await withTimeout(
        supabase.from('schools').select('id').limit(1),
        1500
      );
      const schoolId = schools?.[0]?.id;

      if (schoolId) {
        const { data: inserted } = await supabase
          .from('students')
          .upsert(
            {
              school_id: schoolId,
              admission_number: newStudent.admissionNumber,
              first_name: newStudent.firstName,
              last_name: newStudent.lastName,
              grade: newStudent.grade,
              section: newStudent.section,
              status: 'ACTIVE',
            },
            { onConflict: 'school_id,admission_number' }
          )
          .select('id')
          .maybeSingle();

        if (inserted?.id) {
          newStudent.id = inserted.id;
        }
      }
    } catch (err) {
      console.warn('[StudentService] Database enrollment notice:', err);
    }

    this.bulkUpsertLocal([newStudent]);
    return newStudent;
  }

  /**
   * Updates student demographic and status details
   */
  static async updateStudent(student: StudentItem): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(
        supabase
          .from('students')
          .update({
            first_name: student.firstName,
            last_name: student.lastName,
            grade: student.grade,
            section: student.section,
            // Postgres enum student_status supports ACTIVE | TRANSPORT_SUSPENDED | ALUMNI
            status: student.status === 'ACTIVE' ? 'ACTIVE' : 'TRANSPORT_SUSPENDED',
          })
          .eq('admission_number', student.admissionNumber),
        1500
      );
    } catch (err) {
      console.warn('[StudentService] Update student notice:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const existing: StudentItem[] = saved ? JSON.parse(saved) : [];
        const updated = existing.map((s) =>
          s.admissionNumber.toUpperCase() === student.admissionNumber.toUpperCase() ? student : s
        );
        this.persistStudents(updated);
      } catch {
        // Fallback
      }
    }
  }

  /**
   * Deletes a student record by admission number
   */
  static async deleteStudent(admissionNumber: string): Promise<void> {
    try {
      const supabase = createClient();
      await withTimeout(
        supabase.from('students').delete().eq('admission_number', admissionNumber),
        1500
      );
    } catch (err) {
      console.warn('[StudentService] Delete student notice:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const existing: StudentItem[] = saved ? JSON.parse(saved) : [];
        const filtered = existing.filter(
          (s) => s.admissionNumber.toUpperCase() !== admissionNumber.toUpperCase()
        );
        this.persistStudents(filtered);
      } catch {
        // Fallback
      }
    }
  }

  /**
   * Upserts multiple students cleanly into localStorage (case-insensitive deduplication)
   */
  static bulkUpsertLocal(incoming: StudentItem[]): StudentItem[] {
    if (typeof window === 'undefined') return incoming;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const current: StudentItem[] = saved ? JSON.parse(saved) : [];
      const byAdm = new Map<string, StudentItem>();

      current.forEach((s) => {
        if (s?.admissionNumber) {
          byAdm.set(s.admissionNumber.toUpperCase(), s);
        }
      });

      incoming.forEach((s) => {
        const key = s.admissionNumber.toUpperCase();
        const prev = byAdm.get(key);
        byAdm.set(key, {
          ...prev,
          ...s,
          id: prev?.id || s.id,
          registrationToken:
            s.registrationToken ||
            prev?.registrationToken ||
            buildRegistrationToken(s.admissionNumber, s.firstName),
          morningRouteName: s.morningRouteName ?? prev?.morningRouteName,
          afternoonRouteName: s.afternoonRouteName ?? prev?.afternoonRouteName,
        });
      });

      const merged = Array.from(byAdm.values());
      this.persistStudents(merged);
      return merged;
    } catch {
      return incoming;
    }
  }

  static persistStudents(students: StudentItem[]): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
      } catch {
        // Fallback
      }
    }
  }
}
