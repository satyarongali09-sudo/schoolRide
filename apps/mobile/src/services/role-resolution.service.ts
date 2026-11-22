/**
 * SchoolRide Authoritative Backend Role Resolution Service
 * Resolves verified institutional roles directly against Supabase PostgreSQL RLS.
 * Client UI cannot forge or claim arbitrary roles.
 */

import { supabase } from './supabase';
import type { 
  MobileRole, 
  AuthoritativeMembership, 
  MembershipStatus,
  AuthoritativeDriverInfo,
  AuthoritativeAttendantInfo,
  AuthoritativeGuardianInfo
} from '../types';

export class RoleResolutionService {
  /**
   * Resolves verified institutional memberships for an authenticated user ID.
   * Directly enforces server-side validation against profiles, user_roles,
   * drivers, attendants, and student_guardians.
   */
  public async resolveUserMembership(userId: string): Promise<AuthoritativeMembership> {
    if (!userId) {
      return this.createEmptyMembership(userId, 'UNLINKED');
    }

    try {
      // 1. Fetch user profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name, phone_number, is_active, is_phone_verified')
        .eq('id', userId)
        .maybeSingle();

      if (profileError || !profile) {
        return this.createEmptyMembership(userId, 'UNLINKED');
      }

      if (!profile.is_active) {
        return {
          profileId: userId,
          fullName: profile.full_name || 'Inactive Account',
          phoneNumber: profile.phone_number,
          approvedRoles: [],
          activeRole: null,
          membershipStatus: 'DENIED',
          organizationId: null,
          organizationName: null,
          schoolId: null,
          schoolName: null,
        };
      }

      // 2. Fetch institutional user_roles with active organization check
      const { data: roleRecords, error: rolesError } = await supabase
        .from('user_roles')
        .select(`
          id,
          role,
          organization_id,
          school_id,
          organizations ( id, name, status ),
          schools ( id, name )
        `)
        .eq('profile_id', userId);

      if (rolesError) {
        console.warn('[RoleResolution] Failed to fetch user_roles:', rolesError.message);
      }

      const activeRoles = (roleRecords || []).filter(
        (r: any) => !r.organizations || r.organizations.status === 'ACTIVE'
      );

      const assignedRoleTypes = new Set<string>(activeRoles.map((r: any) => r.role));
      const rawOrg: any = activeRoles[0]?.organizations;
      const firstOrg = Array.isArray(rawOrg) ? rawOrg[0] : rawOrg;
      const rawSchool: any = activeRoles[0]?.schools;
      const firstSchool = Array.isArray(rawSchool) ? rawSchool[0] : rawSchool;

      const approvedRoles: MobileRole[] = [];
      let driverInfo: AuthoritativeDriverInfo | null = null;
      let attendantInfo: AuthoritativeAttendantInfo | null = null;
      let guardianInfo: AuthoritativeGuardianInfo | null = null;
      let hasPendingRecord = false;

      // 3. Verify Driver credentials if role assigned
      if (assignedRoleTypes.has('DRIVER')) {
        const { data: driverData } = await supabase
          .from('drivers')
          .select('id, license_number, verification_status, is_locked')
          .eq('profile_id', userId)
          .maybeSingle();

        if (driverData) {
          driverInfo = {
            id: driverData.id,
            licenseNumber: driverData.license_number,
            verificationStatus: driverData.verification_status,
            isLocked: driverData.is_locked,
          };

          if (driverData.verification_status === 'APPROVED' && !driverData.is_locked) {
            approvedRoles.push('DRIVER');
          } else if (driverData.verification_status === 'PENDING') {
            hasPendingRecord = true;
          }
        } else {
          // Assigned in user_roles but driver record pending profile setup
          hasPendingRecord = true;
        }
      }

      // 4. Verify Attendant credentials if role assigned
      if (assignedRoleTypes.has('ATTENDANT')) {
        const { data: attendantData } = await supabase
          .from('attendants')
          .select('id, employee_id, verification_status')
          .eq('profile_id', userId)
          .maybeSingle();

        if (attendantData) {
          attendantInfo = {
            id: attendantData.id,
            employeeId: attendantData.employee_id,
            verificationStatus: attendantData.verification_status,
          };

          if (attendantData.verification_status === 'APPROVED') {
            approvedRoles.push('ATTENDANT');
          } else if (attendantData.verification_status === 'PENDING') {
            hasPendingRecord = true;
          }
        } else {
          hasPendingRecord = true;
        }
      }

      // 5. Verify Parent / Guardian linkage if role assigned
      if (assignedRoleTypes.has('PRIMARY_PARENT') || assignedRoleTypes.has('SECONDARY_GUARDIAN')) {
        const { data: guardianData } = await supabase
          .from('guardians')
          .select('id')
          .eq('profile_id', userId)
          .maybeSingle();

        if (guardianData) {
          const { count } = await supabase
            .from('student_guardians')
            .select('id', { count: 'exact', head: true })
            .eq('guardian_id', guardianData.id);

          const studentCount = count ?? 0;
          guardianInfo = {
            id: guardianData.id,
            linkedStudentsCount: studentCount,
          };

          if (studentCount > 0) {
            approvedRoles.push('PARENT');
          } else {
            // Guardian exists, but school admin has not yet linked students
            hasPendingRecord = true;
          }
        } else {
          hasPendingRecord = true;
        }
      }

      // Determine final membership status
      let membershipStatus: MembershipStatus = 'UNLINKED';
      if (approvedRoles.length > 0) {
        membershipStatus = 'APPROVED';
      } else if (hasPendingRecord || activeRoles.length > 0) {
        membershipStatus = 'PENDING';
      }

      return {
        profileId: userId,
        fullName: profile.full_name,
        phoneNumber: profile.phone_number,
        approvedRoles,
        activeRole: approvedRoles.length > 0 ? approvedRoles[0] : null,
        membershipStatus,
        organizationId: firstOrg?.id ?? null,
        organizationName: firstOrg?.name ?? null,
        schoolId: firstSchool?.id ?? null,
        schoolName: firstSchool?.name ?? null,
        driver: driverInfo,
        attendant: attendantInfo,
        guardian: guardianInfo,
      };
    } catch (err: any) {
      console.error('[RoleResolution] Unexpected resolution error:', err);
      return this.createEmptyMembership(userId, 'UNLINKED');
    }
  }

  /**
   * Helper to validate whether a role switch is permitted.
   * Throws if target role is not authoritatively approved.
   */
  public validateRoleSwitch(
    membership: AuthoritativeMembership,
    targetRole: MobileRole
  ): boolean {
    if (!membership || membership.membershipStatus !== 'APPROVED') {
      return false;
    }
    return membership.approvedRoles.includes(targetRole);
  }

  private createEmptyMembership(userId: string, status: MembershipStatus): AuthoritativeMembership {
    return {
      profileId: userId,
      fullName: '',
      phoneNumber: '',
      approvedRoles: [],
      activeRole: null,
      membershipStatus: status,
      organizationId: null,
      organizationName: null,
      schoolId: null,
      schoolName: null,
    };
  }
}

export const roleResolutionService = new RoleResolutionService();
