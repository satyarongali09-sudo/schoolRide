/**
 * SchoolRide Shift PIN Login Screen
 * Fast 4-digit PIN access for authorized fleet drivers on shared bus tablets.
 * Enforces server-side 5-failure lockout via verify_driver_shift_pin RPC.
 */

import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text, TextInput } from '../../components/ChalkText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { BigButton } from '../../components/BigButton';
import { colors, spacing, radii, typography, layout } from '../../theme';
import { formatIndianPhoneNumber } from '../../utilities/formatters';

interface ShiftPinLoginScreenProps {
  onSuccess?: () => void;
  onBackToPhoneOtp: () => void;
}

export const ShiftPinLoginScreen: React.FC<ShiftPinLoginScreenProps> = ({
  onSuccess,
  onBackToPhoneOtp,
}) => {
  const { loginWithShiftPin, isLoading, error: authError, clearError } = useAuth();

  const [phone, setPhone] = useState('+919877770001');
  const [pin, setPin] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const displayError = localError || authError;

  const handleVerifyPin = async () => {
    setLocalError(null);
    clearError();

    const phoneValidation = formatIndianPhoneNumber(phone);
    if (!phoneValidation.valid) {
      setLocalError(phoneValidation.error || 'Invalid Indian phone number');
      return;
    }

    if (!/^\d{4}$/.test(pin.trim())) {
      setLocalError('Shift PIN must be exactly 4 digits');
      return;
    }

    setSubmitting(true);
    const res = await loginWithShiftPin(phoneValidation.formatted, pin.trim());
    setSubmitting(false);

    if (res.success) {
      onSuccess?.();
    } else {
      setLocalError(res.message || 'Incorrect Shift PIN or unapproved credentials');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.inner}
      >
        <View style={styles.header}>
          <View style={styles.badgeIcon}>
            <Ionicons name="keypad" size={26} color={colors.textInverse} />
          </View>
          <Text style={styles.title}>Daily Shift Unlock</Text>
          <Text style={styles.subtitle}>Fast 4-digit PIN access for shared bus tablet</Text>
        </View>

        <View style={styles.card}>
          {displayError && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.dangerLight} />
              <Text style={styles.errorText}>{displayError}</Text>
            </View>
          )}

          <Text style={styles.label}>Driver Registered Mobile</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={(text) => {
              setPhone(text);
              if (localError) setLocalError(null);
            }}
            placeholder="+919877770001"
            placeholderTextColor={colors.textMuted}
            keyboardType="phone-pad"
            editable={!submitting && !isLoading}
          />

          <Text style={styles.label}>4-Digit Shift PIN</Text>
          <TextInput
            style={[styles.input, styles.pinInput]}
            value={pin}
            onChangeText={(text) => {
              setPin(text);
              if (localError) setLocalError(null);
            }}
            placeholder="••••"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={4}
            secureTextEntry
            editable={!submitting && !isLoading}
          />

          <View style={styles.securityNote}>
            <Ionicons name="shield-checkmark-outline" size={14} color={colors.textMuted} />
            <Text style={styles.securityNoteText}>
              5 consecutive failed attempts will lock this account until school dispatch unlocks it.
            </Text>
          </View>

          <BigButton
            title={submitting || isLoading ? 'Verifying PIN...' : 'Start Daily Shift'}
            icon="lock-open-outline"
            onPress={handleVerifyPin}
            loading={submitting || isLoading}
          />

          <BigButton
            title="Back to Phone / Email Login"
            icon="arrow-back-outline"
            variant="secondary"
            compact
            onPress={onBackToPhoneOtp}
            disabled={submitting || isLoading}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  inner: { flex: 1, justifyContent: 'center', padding: spacing.xl },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  badgeIcon: {
    width: 52,
    height: 52,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: typography.fontSize.titleLg,
    fontWeight: typography.fontWeight.heavy,
    color: colors.primaryLight,
  },
  subtitle: {
    fontSize: typography.fontSize.caption + 1,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: {
    fontSize: typography.fontSize.caption + 1,
    fontWeight: typography.fontWeight.bold,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    height: layout.inputHeight,
    fontSize: typography.fontSize.body,
    fontFamily: typography.fontFamily.mono,
    marginBottom: spacing.md,
  },
  pinInput: {
    fontSize: 28,
    textAlign: 'center',
    letterSpacing: 12,
    fontWeight: typography.fontWeight.black,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.md,
  },
  securityNoteText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: typography.fontSize.caption,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.dangerBackground,
    padding: spacing.md,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  errorText: {
    flex: 1,
    color: colors.dangerLight,
    fontSize: typography.fontSize.bodySm,
    fontWeight: typography.fontWeight.semibold,
  },
});
