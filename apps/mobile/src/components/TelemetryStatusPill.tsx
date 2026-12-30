/**
 * Telemetry Health Badge
 * Communicates GPS freshness at a glance: Live (<15s), Delayed (15-60s), Stale (>60s), Lost (>180s), or Standby.
 */

import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { Text } from './ChalkText';
import { colors, radii, spacing, typography } from '../theme';

export type TelemetryHealth = 'LIVE' | 'DELAYED' | 'STALE' | 'LOST' | 'STANDBY';

interface TelemetryStatusPillProps {
  health: TelemetryHealth;
  labelOverride?: string;
}

const HEALTH_STYLE_MAP: Record<
  TelemetryHealth,
  { bg: string; border: string; dot: string; text: string; defaultLabel: string }
> = {
  LIVE: {
    bg: colors.successBackground,
    border: colors.success,
    dot: colors.successLight,
    text: colors.successLight,
    defaultLabel: 'LIVE GPS',
  },
  DELAYED: {
    bg: colors.warningBackground,
    border: colors.warning,
    dot: colors.primaryLight,
    text: colors.primaryLight,
    defaultLabel: 'DELAYED',
  },
  STALE: {
    bg: colors.surfaceElevated,
    border: colors.textMuted,
    dot: colors.textSecondary,
    text: colors.textSecondary,
    defaultLabel: 'SIGNAL STALE',
  },
  LOST: {
    bg: colors.dangerBackground,
    border: colors.danger,
    dot: colors.dangerLight,
    text: colors.dangerLight,
    defaultLabel: 'GPS LOST',
  },
  STANDBY: {
    bg: colors.surfaceElevated,
    border: colors.border,
    dot: colors.textMuted,
    text: colors.textMuted,
    defaultLabel: 'STANDBY',
  },
};

export const TelemetryStatusPill: React.FC<TelemetryStatusPillProps> = ({
  health,
  labelOverride,
}) => {
  const cfg = HEALTH_STYLE_MAP[health];

  return (
    <View style={[styles.pill, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
      <View style={[styles.dot, { backgroundColor: cfg.dot }]} />
      <Text style={[styles.label, { color: cfg.text }]}>
        {labelOverride || cfg.defaultLabel}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.heavy,
    letterSpacing: 0.6,
  },
});
