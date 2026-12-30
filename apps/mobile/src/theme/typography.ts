/**
 * SchoolRide Mobile Design Tokens — Typography
 * Derived from @schoolride/types so typography scale and weights stay synchronized with web.
 */

import { Platform, TextStyle } from 'react-native';
import { SCHOOLRIDE_TYPOGRAPHY } from '@schoolride/types';

export const CHALK_FONT = 'Schoolbell';

export const typography = {
  fontFamily: {
    sans: CHALK_FONT,
    mono: CHALK_FONT,
    systemMono: Platform.select({
      ios: SCHOOLRIDE_TYPOGRAPHY.fontFamily.mobileMonoIos,
      android: SCHOOLRIDE_TYPOGRAPHY.fontFamily.mobileMonoAndroid,
      default: SCHOOLRIDE_TYPOGRAPHY.fontFamily.mobileMonoAndroid,
    }),
  },

  fontSize: SCHOOLRIDE_TYPOGRAPHY.fontSize,
  lineHeight: SCHOOLRIDE_TYPOGRAPHY.lineHeight,
  fontWeight: SCHOOLRIDE_TYPOGRAPHY.fontWeight,

  // Pre-composed text styles (Schoolbell chalkboard handwriting across every surface)
  variants: {
    brandHeader: {
      fontFamily: CHALK_FONT,
      fontSize: 32,
      fontWeight: '400',
      letterSpacing: 2,
    } as TextStyle,

    cardTitle: {
      fontFamily: CHALK_FONT,
      fontSize: 19,
      fontWeight: '400',
      letterSpacing: 0.1,
    } as TextStyle,

    metricValue: {
      fontFamily: CHALK_FONT,
      fontSize: 32,
      fontWeight: '400',
      fontVariant: ['tabular-nums'],
    } as TextStyle,

    otpInput: {
      fontFamily: CHALK_FONT,
      fontSize: 24,
      fontWeight: '400',
      letterSpacing: 8,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    } as TextStyle,

    monoCode: {
      fontFamily: CHALK_FONT,
      fontWeight: '400',
      fontVariant: ['tabular-nums'],
    } as TextStyle,
  },
} as const;
