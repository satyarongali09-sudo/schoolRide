import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '../../components/ChalkText';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { safetyIncidentService } from '../../services/safety-incident.service';
import { tripService } from '../../services/trip.service';
import { colors, radii, spacing, typography } from '../../theme';

interface PreTripChecklistScreenProps {
  onCompleted: () => void;
  onCancel: () => void;
}

export const PreTripChecklistScreen: React.FC<PreTripChecklistScreenProps> = ({
  onCompleted,
  onCancel,
}) => {
  const initial = safetyIncidentService.getChecklist();
  const [brakesChecked, setBrakesChecked] = useState(initial.brakesChecked);
  const [emergencyExitChecked, setEmergencyExitChecked] = useState(initial.emergencyExitChecked);
  const [firstAidKitChecked, setFirstAidKitChecked] = useState(initial.firstAidKitChecked);
  const [fireExtinguisherChecked, setFireExtinguisherChecked] = useState(initial.fireExtinguisherChecked);
  const [odometer, setOdometer] = useState(initial.odometerKm || '42180');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleToggle = (key: 'brakes' | 'exit' | 'firstAid' | 'fire') => {
    setErrorMsg(null);
    Haptics.selectionAsync().catch(() => {});
    if (key === 'brakes') {
      const next = !brakesChecked;
      setBrakesChecked(next);
      safetyIncidentService.setChecklistItem('brakesChecked', next);
    } else if (key === 'exit') {
      const next = !emergencyExitChecked;
      setEmergencyExitChecked(next);
      safetyIncidentService.setChecklistItem('emergencyExitChecked', next);
    } else if (key === 'firstAid') {
      const next = !firstAidKitChecked;
      setFirstAidKitChecked(next);
      safetyIncidentService.setChecklistItem('firstAidKitChecked', next);
    } else if (key === 'fire') {
      const next = !fireExtinguisherChecked;
      setFireExtinguisherChecked(next);
      safetyIncidentService.setChecklistItem('fireExtinguisherChecked', next);
    }
  };

  const handleCertify = () => {
    safetyIncidentService.setOdometer(odometer.trim());
    const activeTripId = tripService.getCachedActiveTrip()?.id || 'trip-active-001';
    const res = safetyIncidentService.submitChecklist(activeTripId);
    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert('Safety Certified', res.message, [{ text: 'OK', onPress: onCompleted }]);
    } else {
      setErrorMsg(res.message);
    }
  };

  const allChecked =
    brakesChecked && emergencyExitChecked && firstAidKitChecked && fireExtinguisherChecked;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header title="Pre-Trip Safety Inspection" role="DRIVER" />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Mandatory Vehicle Safety Audit</Text>
            <View style={styles.progressBadge}>
              <Text style={styles.progressText}>
                {[brakesChecked, emergencyExitChecked, firstAidKitChecked, fireExtinguisherChecked].filter(Boolean).length}/4 Verified
              </Text>
            </View>
          </View>
          <Text style={styles.subtitle}>
            Verify all 4 safety checkpoints before beginning student pickup.
          </Text>

          <Text style={styles.odoLabel}>Opening Odometer (km)</Text>
          <TextInput
            style={styles.odoInput}
            value={odometer}
            onChangeText={setOdometer}
            keyboardType="numeric"
            placeholder="42180"
            placeholderTextColor={colors.textMuted}
          />

          {errorMsg && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          {[
            {
              key: 'brakes' as const,
              checked: brakesChecked,
              title: '1. Brakes, Tyres & Steering',
              desc: 'Air/hydraulic pressure verified, tread depth OK, steering firm',
            },
            {
              key: 'exit' as const,
              checked: emergencyExitChecked,
              title: '2. Emergency Exit Door & Windows',
              desc: 'Rear emergency exit unlocked & clear, window bars secure',
            },
            {
              key: 'firstAid' as const,
              checked: firstAidKitChecked,
              title: '3. First Aid Medical Kit',
              desc: 'Antiseptic, sterile bandages, and emergency kit stocked',
            },
            {
              key: 'fire' as const,
              checked: fireExtinguisherChecked,
              title: '4. Fire Extinguisher (ABC Type)',
              desc: 'Pressure gauge in GREEN zone, safety pin intact near cabin',
            },
          ].map((item) => (
            <TouchableOpacity
              key={item.key}
              style={[styles.checkItem, item.checked && styles.checkItemActive]}
              onPress={() => handleToggle(item.key)}
              activeOpacity={0.85}
            >
              <View style={[styles.checkbox, item.checked && styles.checkboxActive]}>
                {item.checked && <Ionicons name="checkmark" size={18} color={colors.textOnSolid} />}
              </View>
              <View style={styles.itemTextCol}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemDesc}>{item.desc}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <BigButton
          title={allChecked ? 'Certify & Proceed to Shift' : 'Verify All 4 Items to Certify'}
          icon="shield-checkmark"
          variant={allChecked ? 'success' : 'primary'}
          disabled={!allChecked}
          onPress={handleCertify}
        />

        <BigButton
          title="Cancel & Return"
          icon="arrow-back-outline"
          variant="secondary"
          compact
          onPress={onCancel}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.huge },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontSize: 18, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  progressBadge: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.25)',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  progressText: {
    fontSize: 11,
    fontWeight: typography.fontWeight.black,
    color: colors.primaryContainerInk,
    fontVariant: ['tabular-nums'],
  },
  subtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 4, marginBottom: 14 },
  odoLabel: { fontSize: 11, fontWeight: typography.fontWeight.bold, color: colors.textSecondary, marginBottom: 4 },
  odoInput: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    height: 46,
    fontFamily: typography.fontFamily.mono,
    fontSize: 16,
    fontWeight: typography.fontWeight.bold,
    marginBottom: 14,
  },
  errorBox: { backgroundColor: colors.dangerBackground, padding: 10, borderRadius: 8, marginBottom: 12 },
  errorText: { color: colors.dangerLight, fontSize: 12, fontWeight: typography.fontWeight.semibold },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  checkItemActive: { borderColor: colors.success, backgroundColor: colors.successBackground },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.textMuted,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  checkboxActive: { backgroundColor: colors.success, borderColor: colors.success },
  itemTextCol: { flex: 1 },
  itemTitle: { fontSize: 14, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  itemDesc: { fontSize: 11, color: colors.textSecondary, marginTop: 2, lineHeight: 16 },
});
