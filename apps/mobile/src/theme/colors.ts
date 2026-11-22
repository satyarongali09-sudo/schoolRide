/**
 * SchoolRide Mobile Design Tokens — Color Palette
 * Fleet dark-mode terminal optimized for high contrast, driver legibility, and daylight visibility.
 */

export const colors = {
  // Backgrounds
  background: '#090d16',
  surface: '#0f172a',
  surfaceElevated: '#1e293b',
  surfaceHighlight: '#334155',

  // Borders
  border: '#334155',
  borderFocus: '#f59e0b',
  borderSubtle: '#1e293b',

  // Brand & Accents
  primary: '#f59e0b', // School Bus Amber
  primaryDark: '#d97706',
  primaryLight: '#fbbf24',

  // Status & Semantics
  success: '#10b981', // Emerald for active / verified
  successLight: '#34d399',
  successBackground: '#064e3b',

  warning: '#f59e0b',
  warningBackground: '#78350f',

  danger: '#ef4444', // Red for errors / emergencies
  dangerLight: '#f87171',
  dangerBackground: '#7f1d1d',

  info: '#3b82f6',
  infoBackground: '#1e3a5f',

  // Typography Neutrals (WCAG AA Compliant on dark background)
  textPrimary: '#ffffff',
  textSecondary: '#94a3b8',
  textMuted: '#64748b',
  textDisabled: '#475569',
  textInverse: '#090d16',

  // Role Badges
  roleDriver: '#f59e0b',
  roleAttendant: '#3b82f6',
  roleParent: '#10b981',
} as const;

export type ColorKey = keyof typeof colors;
