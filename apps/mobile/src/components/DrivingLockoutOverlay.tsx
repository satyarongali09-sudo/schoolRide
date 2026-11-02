import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

interface DrivingLockoutOverlayProps {
  speedKmh: number;
  nextStopName?: string;
  onSosTrigger: () => void;
}

export const DrivingLockoutOverlay: React.FC<DrivingLockoutOverlayProps> = ({
  speedKmh,
  nextStopName,
  onSosTrigger,
}) => {
  return (
    <View style={styles.overlay}>
      <View style={styles.content}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>🛡️ DRIVING SAFETY LOCKOUT</Text>
        </View>

        <Text style={styles.speedDisplay}>{Math.round(speedKmh)}</Text>
        <Text style={styles.speedUnit}>KM / H</Text>

        <Text style={styles.warningTitle}>Vehicle in Motion (&gt; 15 km/h)</Text>
        <Text style={styles.warningSubtitle}>
          Screen interaction is locked to keep driver attention on the road. Attendant manages passenger manifest.
        </Text>

        {nextStopName && (
          <View style={styles.stopCard}>
            <Text style={styles.stopLabel}>NEXT SEQUENCED STOP:</Text>
            <Text style={styles.stopName}>{nextStopName}</Text>
          </View>
        )}

        <TouchableOpacity onPress={onSosTrigger} style={styles.sosButton} activeOpacity={0.8}>
          <Text style={styles.sosText}>EMERGENCY SOS</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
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
    backgroundColor: '#dc2626',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 20,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  speedDisplay: {
    fontSize: 84,
    fontWeight: '900',
    color: '#f59e0b',
    lineHeight: 88,
  },
  speedUnit: {
    fontSize: 16,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 2,
    marginBottom: 16,
  },
  warningTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
  },
  warningSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
  },
  stopCard: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 28,
  },
  stopLabel: {
    fontSize: 11,
    color: '#f59e0b',
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  stopName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'center',
  },
  sosButton: {
    backgroundColor: '#ef4444',
    paddingVertical: 18,
    paddingHorizontal: 36,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fca5a5',
  },
  sosText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
});
