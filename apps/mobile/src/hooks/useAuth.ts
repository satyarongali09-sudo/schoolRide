/**
 * SchoolRide useAuth Hook
 * Exposes authoritative authentication and verified role states to React components.
 */

import { useAuthStore } from '../stores/useAuthStore';

export const useAuth = () => {
  const session = useAuthStore((state) => state.session);
  const user = useAuthStore((state) => state.user);
  const membership = useAuthStore((state) => state.membership);
  const activeRole = useAuthStore((state) => state.activeRole);
  const approvedRoles = useAuthStore((state) => state.approvedRoles);
  const membershipStatus = useAuthStore((state) => state.membershipStatus);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const error = useAuthStore((state) => state.error);

  const loginWithOtp = useAuthStore((state) => state.loginWithOtp);
  const requestOtp = useAuthStore((state) => state.requestOtp);
  const loginWithShiftPin = useAuthStore((state) => state.loginWithShiftPin);
  const switchRole = useAuthStore((state) => state.switchRole);
  const refreshMembership = useAuthStore((state) => state.refreshMembership);
  const logout = useAuthStore((state) => state.logout);
  const clearError = useAuthStore((state) => state.clearError);

  const isAuthenticated = !!user || !!session;
  const isApproved = membershipStatus === 'APPROVED';
  const isPending = membershipStatus === 'PENDING';
  const hasMultipleRoles = approvedRoles.length > 1;

  return {
    session,
    user,
    membership,
    activeRole,
    approvedRoles,
    membershipStatus,
    isLoading,
    isInitialized,
    error,
    isAuthenticated,
    isApproved,
    isPending,
    hasMultipleRoles,

    loginWithOtp,
    requestOtp,
    loginWithShiftPin,
    switchRole,
    refreshMembership,
    logout,
    clearError,
  };
};
