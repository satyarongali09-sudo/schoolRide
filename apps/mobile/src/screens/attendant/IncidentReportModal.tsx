import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Text, TextInput } from '../../components/ChalkText';
import { safetyIncidentService } from '../../services/safety-incident.service';
import { tripService } from '../../services/trip.service';
import { locationService } from '../../services/location.service';
import { BigButton } from '../../components/BigButton';
import { colors, radii, typography } from '../../theme';

interface IncidentReportModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type IncidentCategory = 'TRAFFIC_DELAY' | 'BREAKDOWN' | 'MEDICAL_EMERGENCY' | 'DETOUR' | 'ACCIDENT';
type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export const IncidentReportModal: React.FC<IncidentReportModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const [category, setCategory] = useState<IncidentCategory>('TRAFFIC_DELAY');
  const [severity, setSeverity] = useState<IncidentSeverity>('MEDIUM');
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = () => {
    if (!description.trim()) {
      setErrorMsg('Please provide a brief description of the incident');
      return;
    }

    const tripId = tripService.getCachedActiveTrip()?.id || 'trip-active-001';
    const gps = locationService.getStatus();
    safetyIncidentService.reportIncident(
      tripId,
      category,
      severity,
      description.trim(),
      undefined,
      gps.latitude && gps.longitude ? { lat: gps.latitude, lng: gps.longitude } : undefined
    );
    setDescription('');
    setErrorMsg(null);
    onSuccess();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <ScrollView>
            <Text style={styles.badge}>OPERATIONAL INCIDENT DISPATCH</Text>
            <Text style={styles.title}>Log Safety or Transit Exception</Text>

            {errorMsg && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            <Text style={styles.label}>Incident Classification</Text>
            <View style={styles.pillGrid}>
              {(['TRAFFIC_DELAY', 'BREAKDOWN', 'MEDICAL_EMERGENCY', 'DETOUR'] as IncidentCategory[]).map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.pill, category === cat && styles.pillActive]}
                  onPress={() => setCategory(cat)}
                >
                  <Text style={[styles.pillText, category === cat && styles.pillTextActive]}>
                    {cat.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Severity Level</Text>
            <View style={styles.pillGrid}>
              {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as IncidentSeverity[]).map((sev) => (
                <TouchableOpacity
                  key={sev}
                  style={[
                    styles.pill,
                    severity === sev && (sev === 'CRITICAL' ? styles.pillCritical : styles.pillActive),
                  ]}
                  onPress={() => setSeverity(sev)}
                >
                  <Text style={[styles.pillText, severity === sev && (sev === 'CRITICAL' ? styles.pillTextCritical : styles.pillTextActive)]}>{sev}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Incident Details</Text>
            <TextInput
              style={styles.textArea}
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Heavy road construction on Road No. 36 causing 15 min delay."
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
            />

            <BigButton
              title="Broadcast Incident to School Dispatch"
              icon="send"
              variant="danger"
              onPress={handleSubmit}
            />

            <BigButton title="Dismiss" variant="secondary" compact onPress={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(31, 41, 55, 0.45)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '85%',
  },
  badge: { fontSize: 10, fontWeight: typography.fontWeight.black, color: colors.primaryLight, letterSpacing: 1, marginBottom: 4 },
  title: { fontSize: 18, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary, marginBottom: 16 },
  errorBox: { backgroundColor: colors.dangerBackground, padding: 10, borderRadius: 8, marginBottom: 12 },
  errorText: { color: colors.dangerLight, fontSize: 12, fontWeight: typography.fontWeight.semibold },
  label: { fontSize: 12, fontWeight: typography.fontWeight.bold, color: colors.textSecondary, marginBottom: 8, marginTop: 6 },
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  pill: { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillCritical: { backgroundColor: colors.danger, borderColor: colors.danger },
  pillText: { color: colors.textSecondary, fontSize: 11, fontWeight: typography.fontWeight.bold },
  pillTextActive: { color: colors.textInverse, fontWeight: typography.fontWeight.black },
  pillTextCritical: { color: colors.textOnSolid, fontWeight: typography.fontWeight.black },
  textArea: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    padding: 12,
    fontSize: 14,
    minHeight: 88,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
});
