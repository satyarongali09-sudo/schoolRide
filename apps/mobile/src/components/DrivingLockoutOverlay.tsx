import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Text } from './ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, typography } from '../theme';

interface DrivingLockoutOverlayProps {
  speedKmh: number;
  nextStopName?: string;
  onSosTrigger: () => void;
  isSimulated?: boolean;
  onPauseSimulation?: () => void;
}

export const DrivingLockoutOverlay: React.FC<DrivingLockoutOverlayProps> = ({
  speedKmh,
  nextStopName,
  onSosTrigger,
  isSimulated = false,
  onPauseSimulation,
}) => {
  return (
    <View style={styles.overlay}>
      <View style={styles.content}>
        <View style={styles.badge}>
          <Ionicons name="shield-checkmark" size={14} color={colors.dangerLight} />
          <Text style={styles.badgeText}>DRIVING SAFETY LOCKOUT</Text>
        </View>

        <View style={styles.speedCard}>
          <Text style={styles.speedDisplay}>{Math.round(speedKmh)}</Text>
          <Text style={styles.speedUnit}>KM / H · IN MOTION</Text>
        </View>

        <Text style={styles.warningTitle}>Vehicle in Motion (&gt; 15 km/h)</Text>
        <Text style={styles.warningSubtitle}>
          Touch controls are locked while moving to keep driver focus on the road.
        </Text>

        {nextStopName && (
          <View style={styles.stopCard}>
            <Text style={styles.stopLabel}>NEXT SCHEDULED STOP</Text>
            <Text style={styles.stopName}>{nextStopName}</Text>
          </View>
        )}

        <TouchableOpacity onPress={onSosTrigger} style={styles.sosButton} activeOpacity={0.85}>
          <Ionicons name="alert-circle" size={22} color={colors.textOnSolid} />
          <Text style={styles.sosText}>EMERGENCY SOS</Text>
        </TouchableOpacity>

        {isSimulated && onPauseSimulation && (
          <TouchableOpacity onPress={onPauseSimulation} style={styles.pauseDemoBtn} activeOpacity={0.8}>
            <Ionicons name="pause-circle-outline" size={18} color={colors.textPrimary} />
            <Text style={styles.pauseDemoText}>Pause Demo Drive (0 km/h)</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(250, 247, 242, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    padding: 24,
  },
  content: {
    alignItems: 'center',
    maxWidth: 380,
    width: '100%',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.dangerBackground,
    borderWidth: 1,
    borderColor: 'rgba(224, 82, 99, 0.25)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: radii.full,
    marginBottom: 20,
  },
  badgeText: {
    color: colors.dangerLight,
    fontSize: 12,
    fontWeight: typography.fontWeight.black,
    letterSpacing: 1,
  },
  speedCard: {
    width: '100%',
    backgroundColor: colors.primarySoft,
    borderWidth: 1.5,
    borderColor: colors.primaryDark,
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  speedDisplay: {
    fontSize: 80,
    fontWeight: typography.fontWeight.black,
    color: colors.primaryContainerInk,
    lineHeight: 86,
    fontVariant: ['tabular-nums'],
  },
  speedUnit: {
    fontSize: 13,
    fontWeight: typography.fontWeight.heavy,
    color: colors.primaryContainerInk,
    letterSpacing: 2,
    marginTop: 4,
  },
  warningTitle: {
    fontSize: 20,
    fontWeight: typography.fontWeight.heavy,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  warningSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 24,
  },
  stopCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 28,
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  stopLabel: {
    fontSize: 11,
    color: colors.primaryLight,
    fontWeight: typography.fontWeight.heavy,
    letterSpacing: 1,
    marginBottom: 4,
  },
  stopName: {
    fontSize: 16,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  sosButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.danger,
    paddingVertical: 18,
    paddingHorizontal: 36,
    borderRadius: radii.md,
    width: '100%',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.dangerLight,
    shadowColor: '#BE123C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  sosText: {
    color: colors.textOnSolid,
    fontSize: 18,
    fontWeight: typography.fontWeight.black,
    letterSpacing: 1.5,
  },
  pauseDemoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    width: '100%',
  },
  pauseDemoText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: typography.fontWeight.bold,
  },
});
