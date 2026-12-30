/**
 * SchoolRide Auth State Store (Zustand)
 * Authoritative client store managing sessions, verified institutional memberships,
 * secure role switching, push token registration, and isolated Offline Demo Mode.
 */

import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { authService, type OtpRequestResult } from '../services/auth.service';
import { roleResolutionService } from '../services/role-resolution.service';
import { notificationService } from '../services/notification.service';
import { offlineQueue } from '../services/offline-queue.service';
import { telemetryService } from '../services/telemetry.service';
import { tripService } from '../services/trip.service';
import { parentService } from '../services/parent.service';
import { studentBoardingService } from '../services/student-boarding.service';
import { safetyIncidentService } from '../services/safety-incident.service';
import { locationService } from '../services/location.service';
import { SecureStorageAdapter } from '../utilities/storage';
import { APP_CONFIG } from '../constants/config';
import type { AuthoritativeMembership, MembershipStatus, MobileRole } from '../types';

function syncDemoModeFlags(enabled: boolean): void {
  offlineQueue.setDemoMode(enabled);
  telemetryService.setDemoMode(enabled);
  locationService.setDemoMode(enabled);
  tripService.setDemoMode(enabled);
  parentService.setDemoMode(enabled);
  studentBoardingService.setDemoMode(enabled);
  safetyIncidentService.setDemoMode(enabled);
}

interface AuthState {
  session: Session | null;
  user: User | null;
  membership: AuthoritativeMembership | null;
  activeRole: MobileRole | null;
  approvedRoles: MobileRole[];
  membershipStatus: MembershipStatus;
  isDemoMode: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;

  initializeAuth: () => Promise<void>;
  requestOtp: (phone: string) => Promise<OtpRequestResult>;
  loginWithOtp: (phone: string, otp: string, fullName?: string) => Promise<{ success: boolean; message?: string }>;
  requestEmailOtp: (email: string) => Promise<OtpRequestResult>;
  requestPasswordReset: (email: string) => Promise<OtpRequestResult>;
  loginWithEmailOtp: (email: string, otp: string) => Promise<{ success: boolean; message?: string }>;
  loginWithEmail: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  loginWithShiftPin: (phone: string, pin: string) => Promise<{ success: boolean; message?: string }>;
  loginDemoRole: (role: MobileRole) => Promise<void>;
  switchRole: (role: MobileRole) => Promise<boolean>;
  refreshMembership: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

let authListenerRegistered = false;

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  membership: null,
  activeRole: null,
  approvedRoles: [],
  membershipStatus: 'IDLE',
  isDemoMode: false,
  isLoading: true,
  isInitialized: false,
  error: null,

  initializeAuth: async () => {
    set({ isLoading: true, error: null });
    offlineQueue.startNetworkSyncListener();
    notificationService.configureChannels().catch(() => {});

    if (!authListenerRegistered) {
      authListenerRegistered = true;
      supabase.auth.onAuthStateChange((event, newSession) => {
        if (event === 'SIGNED_OUT' || !newSession) {
          if (!get().isDemoMode) {
            set({
              session: null,
              user: null,
              membership: null,
              activeRole: null,
              approvedRoles: [],
              membershipStatus: 'IDLE',
            });
          }
        } else if (event === 'TOKEN_REFRESHED' && newSession) {
          set({ session: newSession, user: newSession.user });
        }
      });
    }

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.user) {
        set({
          session: null,
          user: null,
          membership: null,
          activeRole: null,
          approvedRoles: [],
          membershipStatus: 'IDLE',
          isDemoMode: false,
          isLoading: false,
          isInitialized: true,
        });
        return;
      }

      const sessionUser = data.session.user;
      const membership = await roleResolutionService.resolveUserMembership(sessionUser.id);
      const storedRole = (await SecureStorageAdapter.getItem(
        APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE
      )) as MobileRole | null;

      const activeRole =
        storedRole && membership.approvedRoles.includes(storedRole)
          ? storedRole
          : membership.activeRole;

      syncDemoModeFlags(false);
      notificationService.registerDeviceToken(sessionUser.id, false).catch(() => {});

      set({
        session: data.session,
        user: sessionUser,
        membership,
        approvedRoles: membership.approvedRoles,
        activeRole,
        membershipStatus: membership.membershipStatus,
        isDemoMode: false,
        isLoading: false,
        isInitialized: true,
      });
    } catch (err: any) {
      console.warn('[useAuthStore] Initialization failed:', err);
      set({
        session: null,
        user: null,
        membership: null,
        activeRole: null,
        approvedRoles: [],
        membershipStatus: 'IDLE',
        isDemoMode: false,
        isLoading: false,
        isInitialized: true,
        error: err?.message,
      });
    }
  },

  requestOtp: async (phone: string) => {
    set({ error: null });
    return authService.requestOtp(phone);
  },

  requestPasswordReset: async (email: string) => {
    set({ error: null });
    return authService.requestPasswordReset(email);
  },

  loginWithOtp: async (phone: string, otp: string, fullName?: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await authService.verifyOtp(phone, otp, fullName);
      if (res.success && res.isDemoFallback) {
        await get().loginDemoRole(res.demoRole || 'PARENT');
        return { success: true };
      }

      if (!res.success || !res.membership) {
        set({ isLoading: false, error: res.message || 'OTP Verification failed' });
        return { success: false, message: res.message };
      }

      syncDemoModeFlags(false);
      const membership = res.membership;
      const activeRole = membership.activeRole;
      if (activeRole) {
        await SecureStorageAdapter.setItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE, activeRole);
      }
      if (res.user?.id) {
        notificationService.registerDeviceToken(res.user.id, false).catch(() => {});
      }

      set({
        session: res.session || null,
        user: res.user || null,
        membership,
        approvedRoles: membership.approvedRoles,
        activeRole,
        membershipStatus: membership.membershipStatus,
        isDemoMode: false,
        isLoading: false,
        error: null,
      });

      return { success: true };
    } catch (err: any) {
      set({ isLoading: false, error: err?.message });
      return { success: false, message: err?.message };
    }
  },

  requestEmailOtp: async (email: string) => {
    set({ error: null });
    return authService.requestEmailOtp(email);
  },

  loginWithEmailOtp: async (email: string, otp: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await authService.verifyEmailOtp(email, otp);
      if (!res.success || !res.membership) {
        set({ isLoading: false, error: res.message || 'Email OTP verification failed' });
        return { success: false, message: res.message };
      }

      syncDemoModeFlags(false);
      const membership = res.membership;
      const activeRole = membership.activeRole;
      if (activeRole) {
        await SecureStorageAdapter.setItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE, activeRole);
      }
      if (res.user?.id) {
        notificationService.registerDeviceToken(res.user.id, false).catch(() => {});
      }

      set({
        session: res.session || null,
        user: res.user || null,
        membership,
        approvedRoles: membership.approvedRoles,
        activeRole,
        membershipStatus: membership.membershipStatus,
        isDemoMode: false,
        isLoading: false,
        error: null,
      });

      return { success: true };
    } catch (err: any) {
      set({ isLoading: false, error: err?.message });
      return { success: false, message: err?.message };
    }
  },

  loginWithEmail: async (email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await authService.loginWithEmail(email, password);
      if (!res.success || !res.membership) {
        set({ isLoading: false, error: res.message || 'Sign in failed' });
        return { success: false, message: res.message };
      }

      syncDemoModeFlags(false);
      const membership = res.membership;
      const activeRole = membership.activeRole;
      if (activeRole) {
        await SecureStorageAdapter.setItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE, activeRole);
      }
      if (res.user?.id) {
        notificationService.registerDeviceToken(res.user.id, false).catch(() => {});
      }

      set({
        session: res.session || null,
        user: res.user || null,
        membership,
        approvedRoles: membership.approvedRoles,
        activeRole,
        membershipStatus: membership.membershipStatus,
        isDemoMode: false,
        isLoading: false,
        error: null,
      });

      return { success: true };
    } catch (err: any) {
      set({ isLoading: false, error: err?.message });
      return { success: false, message: err?.message };
    }
  },

  loginWithShiftPin: async (phone: string, pin: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await authService.verifyShiftPin(phone, pin);
      if (!res.success || !res.membership) {
        set({ isLoading: false, error: res.message || 'Shift PIN verification failed' });
        return { success: false, message: res.message };
      }

      syncDemoModeFlags(false);
      const membership = res.membership;
      const activeRole = membership.activeRole;
      if (activeRole) {
        await SecureStorageAdapter.setItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE, activeRole);
      }

      set({
        user: res.user || null,
        membership,
        approvedRoles: membership.approvedRoles,
        activeRole,
        membershipStatus: membership.membershipStatus,
        isDemoMode: false,
        isLoading: false,
        error: null,
      });

      return { success: true };
    } catch (err: any) {
      set({ isLoading: false, error: err?.message });
      return { success: false, message: err?.message };
    }
  },

  loginDemoRole: async (role: MobileRole) => {
    syncDemoModeFlags(true);
    const nameMap: Record<MobileRole, { name: string; phone: string; uid: string }> = {
      DRIVER: { name: 'Ramesh Kumar', phone: '+919877770001', uid: '10000000-0000-4000-8000-000000000001' },
      ATTENDANT: { name: 'Lakshmi Devi', phone: '+919877770002', uid: '10000000-0000-4000-8000-000000000002' },
      PARENT: { name: 'Sunita Sharma', phone: '+919876543210', uid: '10000000-0000-4000-8000-000000000003' },
    };
    const info = nameMap[role];
    const membership: AuthoritativeMembership = {
      profileId: info.uid,
      fullName: info.name,
      phoneNumber: info.phone,
      approvedRoles: ['DRIVER', 'ATTENDANT', 'PARENT'],
      activeRole: role,
      membershipStatus: 'APPROVED',
      organizationId: 'a0000000-0000-4000-8000-000000000001',
      organizationName: 'Delhi Public School Society Hyderabad',
      schoolId: 'b0000000-0000-4000-8000-000000000001',
      schoolName: 'DPS Madhapur Campus',
      isDemoMode: true,
      driver: {
        id: '20000000-0000-4000-8000-000000000001',
        licenseNumber: 'TS09-DL-2024-001',
        verificationStatus: 'APPROVED',
        isLocked: false,
      },
      attendant: {
        id: '20000000-0000-4000-8000-000000000002',
        employeeId: 'ATT-101',
        verificationStatus: 'APPROVED',
      },
      guardian: {
        id: '20000000-0000-4000-8000-000000000003',
        linkedStudentsCount: 2,
      },
    };

    authService.setMobileSession({
      driverId: '20000000-0000-4000-8000-000000000001',
      name: info.name,
      phone: info.phone,
      role,
      isVerified: true,
      assignedVehicleId: 'c0000000-0000-4000-8000-000000000001',
      assignedVehicleNumber: 'TS09UA0001',
      assignedRouteId: 'd0000000-0000-4000-8000-000000000001',
      assignedRouteName: 'Route 101 — Jubilee Hills Express',
      token: 'demo-offline-token',
      shiftPinConfigured: true,
    });

    set({
      session: null,
      user: { id: info.uid, phone: info.phone } as User,
      membership,
      approvedRoles: membership.approvedRoles,
      activeRole: role,
      membershipStatus: 'APPROVED',
      isDemoMode: true,
      isLoading: false,
      isInitialized: true,
      error: null,
    });
  },

  switchRole: async (role: MobileRole) => {
    const { membership, approvedRoles } = get();
    if (!membership || !approvedRoles.includes(role)) {
      console.warn(`[useAuthStore] Unauthorized role switch rejected: ${role}`);
      return false;
    }

    await SecureStorageAdapter.setItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE, role);
    set({
      activeRole: role,
      membership: { ...membership, activeRole: role },
    });
    return true;
  },

  refreshMembership: async () => {
    const { user, isDemoMode } = get();
    if (!user || isDemoMode) return;

    set({ isLoading: true });
    const membership = await roleResolutionService.resolveUserMembership(user.id);
    set({
      membership,
      approvedRoles: membership.approvedRoles,
      activeRole: membership.approvedRoles.includes(get().activeRole as any)
        ? get().activeRole
        : membership.activeRole,
      membershipStatus: membership.membershipStatus,
      isLoading: false,
    });
  },

  logout: async () => {
    const uid = get().user?.id;
    const demo = get().isDemoMode;
    set({ isLoading: true });
    if (uid && !demo) {
      await notificationService.unregisterDeviceToken(uid);
    }
    await locationService.stopTracking();
    telemetryService.releaseAllChannels();
    syncDemoModeFlags(false);
    await authService.logout();
    await SecureStorageAdapter.removeItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE);
    set({
      session: null,
      user: null,
      membership: null,
      activeRole: null,
      approvedRoles: [],
      membershipStatus: 'IDLE',
      isDemoMode: false,
      isLoading: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));
