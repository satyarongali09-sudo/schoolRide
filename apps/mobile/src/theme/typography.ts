/**
 * SchoolRide Mobile Design Tokens — Typography
 * Microtypography standards: tabular numbers for metrics/times, negative tracking on headers.
 */

import { Platform, TextStyle } from 'react-native';

export const typography = {
  fontFamily: {
    sans: Platform.select({ ios: 'System', android: 'Roboto', default: 'System' }),
    mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },

  fontSize: {
    caption: 11,
    bodySm: 13,
    body: 15,
    bodyLg: 17,
    titleSm: 18,
    title: 22,
    titleLg: 26,
    display: 32,
    huge: 40,
  },

  lineHeight: {
    caption: 14,
    bodySm: 18,
    body: 22,
    bodyLg: 24,
    titleSm: 24,
    title: 28,
    titleLg: 32,
    display: 38,
    huge: 48,
  },

  fontWeight: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    heavy: '800' as const,
    black: '900' as const,
  },

  // Pre-composed text styles
  variants: {
    brandHeader: {
      fontSize: 28,
      fontWeight: '900',
      letterSpacing: 2,
    } as TextStyle,

    cardTitle: {
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.2,
    } as TextStyle,

    metricValue: {
      fontSize: 32,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    } as TextStyle,

    otpInput: {
      fontSize: 24,
      fontWeight: '800',
      letterSpacing: 8,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    } as TextStyle,

    monoCode: {
      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
      fontVariant: ['tabular-nums'],
    } as TextStyle,
  },
} as const;
