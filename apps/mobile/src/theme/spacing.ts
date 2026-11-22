/**
 * SchoolRide Mobile Design Tokens — Spacing & Layout
 * 4px harmonic grid system for consistent margins, paddings, and touch targets.
 */

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const layout = {
  screenPadding: 16,
  cardPadding: 20,
  minTouchTarget: 48, // 48dp Android touch target guideline
  inputHeight: 52,
  buttonHeight: 52,
  largeButtonHeight: 64,
} as const;

export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;
