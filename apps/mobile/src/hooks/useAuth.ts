/**
 * SchoolRide useAuth Hook
 * Clean React hook exposing verified session, active role, and role switching actions.
 */

import { useAuthStore } from '../stores/useAuthStore';

export const useAuth = () => {
  const session = useAuthStore((state) => state.session);
  const user = useAuthStore((state) => state.user);
  const membership = useAuthStore((state) => state.membership);
  const activeRole = useAuthStore((state) => state.activeRole);
  const approvedRoles = useAuthStore((state) => state.approvedRoles);
  const membershipStatus = useAuthStore((state) => state.membershipStatus);
  const isDemoMode = useAuthStore((state) => state.isDemoMode);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const error = useAuthStore((state) => state.error);

  const requestOtp = useAuthStore((state) => state.requestOtp);
  const loginWithOtp = useAuthStore((state) => state.loginWithOtp);
  const requestEmailOtp = useAuthStore((state) => state.requestEmailOtp);
  const requestPasswordReset = useAuthStore((state) => state.requestPasswordReset);
  const loginWithEmailOtp = useAuthStore((state) => state.loginWithEmailOtp);
  const loginWithEmail = useAuthStore((state) => state.loginWithEmail);
  const loginWithShiftPin = useAuthStore((state) => state.loginWithShiftPin);
  const loginDemoRole = useAuthStore((state) => state.loginDemoRole);
  const switchRole = useAuthStore((state) => state.switchRole);
  const refreshMembership = useAuthStore((state) => state.refreshMembership);
  const logout = useAuthStore((state) => state.logout);
  const clearError = useAuthStore((state) => state.clearError);

  return {
    session,
    user,
    membership,
    activeRole,
    approvedRoles,
    membershipStatus,
    isDemoMode,
    isAuthenticated: !!user || !!session,
    hasMultipleRoles: approvedRoles.length > 1,
    isLoading,
    isInitialized,
    error,
    requestOtp,
    loginWithOtp,
    requestEmailOtp,
    requestPasswordReset,
    loginWithEmailOtp,
    loginWithEmail,
    loginWithShiftPin,
    loginDemoRole,
    switchRole,
    refreshMembership,
    logout,
    clearError,
  };
};
