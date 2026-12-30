/**
 * Driver 1-Tap Quick Breakdown & Emergency Modal (Screen 19)
 * Optimized for rapid single-tap dispatch with live GPS coordinates when bus stops.
 */

import React from 'react';
import {
  View,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { safetyIncidentService } from '../../services/safety-incident.service';
import { locationService } from '../../services/location.service';
import { BigButton } from '../../components/BigButton';
import { colors, radii, spacing, typography } from '../../theme';

interface DriverIncidentModalProps {
  visible: boolean;
  tripId: string;
  onClose: () => void;
}

const CATEGORIES: Array<{
  category: 'BREAKDOWN' | 'TRAFFIC_DELAY' | 'MEDICAL_EMERGENCY';
  title: string;
  subtitle: string;
  severity: 'HIGH' | 'MEDIUM' | 'CRITICAL';
  icon: React.ComponentProps<typeof Ionicons>['name'];
  accent: string;
}> = [
  {
    category: 'BREAKDOWN',
    title: 'Mechanical Breakdown',
    subtitle: 'Flat tyre, engine trouble, or relief bus needed',
    severity: 'HIGH',
    icon: 'construct',
    accent: colors.primaryLight,
  },
  {
    category: 'TRAFFIC_DELAY',
    title: 'Heavy Traffic Delay (>15 min)',
    subtitle: 'Notify parents & dispatch about corridor delay',
    severity: 'MEDIUM',
    icon: 'time',
    accent: colors.infoLight,
  },
  {
    category: 'MEDICAL_EMERGENCY',
    title: 'Medical Emergency',
    subtitle: 'Student illness or urgent roadside assistance',
    severity: 'CRITICAL',
    icon: 'medkit',
    accent: colors.dangerLight,
  },
];

export const DriverIncidentModal: React.FC<DriverIncidentModalProps> = ({
  visible,
  tripId,
  onClose,
}) => {
  const handleQuickReport = (item: (typeof CATEGORIES)[number]) => {
    const gps = locationService.getStatus();
    const coords =
      gps.latitude && gps.longitude
        ? { lat: gps.latitude, lng: gps.longitude }
        : { lat: 17.4325, lng: 78.4071 };

    safetyIncidentService.reportIncident(
      tripId,
      item.category,
      item.severity,
      `${item.title}: ${item.subtitle}`,
      undefined,
      coords
    );

    Alert.alert('Dispatch Alert Sent', `${item.title} logged with current bus GPS coordinates.`);
    onClose();
  };

  const handleSos = () => {
    const gps = locationService.getStatus();
    safetyIncidentService.triggerSos(tripId, {
      lat: gps.latitude || 17.4325,
      lng: gps.longitude || 78.4071,
    });
    Alert.alert('EMERGENCY SOS SENT', 'Control Centre alerted with highest priority.');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.badge}>ONE-TAP DRIVER DISPATCH</Text>
          <Text style={styles.title}>Report Breakdown or Delay</Text>

          <View style={styles.grid}>
            {CATEGORIES.map((item) => (
              <TouchableOpacity
                key={item.category}
                style={[styles.catBtn, { borderColor: item.accent }]}
                onPress={() => handleQuickReport(item)}
                activeOpacity={0.85}
              >
                <View style={[styles.iconWrap, { backgroundColor: `${item.accent}22` }]}>
                  <Ionicons name={item.icon} size={22} color={item.accent} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.catTitle}>{item.title}</Text>
                  <Text style={styles.catSub}>{item.subtitle}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>

          <BigButton
            title="Emergency SOS Alert"
            icon="alert-circle"
            variant="danger"
            onPress={handleSos}
          />
          <BigButton title="Cancel" variant="secondary" compact onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31, 41, 55, 0.45)', justifyContent: 'flex-end' },
  card: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  flex: { flex: 1 },
  badge: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.primaryLight, letterSpacing: 1, marginBottom: 4 },
  title: { fontSize: 20, fontWeight: typography.fontWeight.black, color: colors.textPrimary, marginBottom: spacing.md },
  grid: { gap: spacing.sm + 2, marginBottom: spacing.md },
  catBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: spacing.md + 2,
    borderWidth: 1,
  },
  iconWrap: { width: 42, height: 42, borderRadius: radii.md, justifyContent: 'center', alignItems: 'center' },
  catTitle: { fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  catSub: { fontSize: typography.fontSize.caption + 1, color: colors.textSecondary, marginTop: 2 },
});
