/**
 * SchoolRide Auth State Store (Zustand)
 * Authoritative client store managing sessions, verified institutional memberships,
 * and secure role switching with escalation barriers.
 */

import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { authService } from '../services/auth.service';
import { roleResolutionService } from '../services/role-resolution.service';
import { SecureStorageAdapter } from '../utilities/storage';
import { APP_CONFIG } from '../constants/config';
import type { AuthoritativeMembership, MembershipStatus, MobileRole } from '../types';

interface AuthState {
  session: Session | null;
  user: User | null;
  membership: AuthoritativeMembership | null;
  activeRole: MobileRole | null;
  approvedRoles: MobileRole[];
  membershipStatus: MembershipStatus;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;

  // Actions
  initializeAuth: () => Promise<void>;
  requestOtp: (phone: string) => Promise<{ success: boolean; message: string }>;
  loginWithOtp: (phone: string, otp: string) => Promise<{ success: boolean; message?: string }>;
  loginWithShiftPin: (phone: string, pin: string) => Promise<{ success: boolean; message?: string }>;
  switchRole: (role: MobileRole) => Promise<boolean>;
  refreshMembership: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  membership: null,
  activeRole: null,
  approvedRoles: [],
  membershipStatus: 'IDLE',
  isLoading: true,
  isInitialized: false,
  error: null,

  initializeAuth: async () => {
    set({ isLoading: true, error: null });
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
          isLoading: false,
          isInitialized: true,
        });
        return;
      }

      const sessionUser = data.session.user;
      const membership = await roleResolutionService.resolveUserMembership(sessionUser.id);

      // Check stored preference for active role
      const storedRole = (await SecureStorageAdapter.getItem(
        APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE
      )) as MobileRole | null;

      const activeRole =
        storedRole && membership.approvedRoles.includes(storedRole)
          ? storedRole
          : membership.activeRole;

      set({
        session: data.session,
        user: sessionUser,
        membership,
        approvedRoles: membership.approvedRoles,
        activeRole,
        membershipStatus: membership.membershipStatus,
        isLoading: false,
        isInitialized: true,
      });

      // Listen for token updates
      supabase.auth.onAuthStateChange(async (event, newSession) => {
        if (event === 'SIGNED_OUT' || !newSession) {
          set({
            session: null,
            user: null,
            membership: null,
            activeRole: null,
            approvedRoles: [],
            membershipStatus: 'IDLE',
          });
        } else if (event === 'TOKEN_REFRESHED' && newSession) {
          set({ session: newSession, user: newSession.user });
        }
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
        isLoading: false,
        isInitialized: true,
        error: err.message,
      });
    }
  },

  requestOtp: async (phone: string) => {
    set({ error: null });
    return authService.requestOtp(phone);
  },

  loginWithOtp: async (phone: string, otp: string) => {
    set({ isLoading: true, error: null });
    try {
      const res = await authService.verifyOtp(phone, otp);
      if (!res.success || !res.membership) {
        set({ isLoading: false, error: res.message || 'OTP Verification failed' });
        return { success: false, message: res.message };
      }

      const membership = res.membership;
      const activeRole = membership.activeRole;

      if (activeRole) {
        await SecureStorageAdapter.setItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE, activeRole);
      }

      set({
        session: res.session || null,
        user: res.user || null,
        membership,
        approvedRoles: membership.approvedRoles,
        activeRole,
        membershipStatus: membership.membershipStatus,
        isLoading: false,
        error: null,
      });

      return { success: true };
    } catch (err: any) {
      set({ isLoading: false, error: err.message });
      return { success: false, message: err.message };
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
        isLoading: false,
        error: null,
      });

      return { success: true };
    } catch (err: any) {
      set({ isLoading: false, error: err.message });
      return { success: false, message: err.message };
    }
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
    const { user } = get();
    if (!user) return;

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
    set({ isLoading: true });
    await authService.logout();
    await SecureStorageAdapter.removeItem(APP_CONFIG.STORAGE_KEYS.ACTIVE_ROLE);
    set({
      session: null,
      user: null,
      membership: null,
      activeRole: null,
      approvedRoles: [],
      membershipStatus: 'IDLE',
      isLoading: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));
