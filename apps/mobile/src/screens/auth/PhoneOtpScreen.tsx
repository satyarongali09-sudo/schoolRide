/**
 * SchoolRide Phone OTP Authentication Screen
 * Secure Phone + SMS OTP login with authoritative server-side role resolution.
 * REMOVED: Client-side role selection buttons (prevents role forgery).
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { BigButton } from '../../components/BigButton';
import { colors, spacing, radii, typography, layout } from '../../theme';
import { formatIndianPhoneNumber } from '../../utilities/formatters';

interface PhoneOtpScreenProps {
  onSuccess?: () => void;
  onUseShiftPin?: () => void;
}

export const PhoneOtpScreen: React.FC<PhoneOtpScreenProps> = ({
  onSuccess,
  onUseShiftPin,
}) => {
  const { requestOtp, loginWithOtp, isLoading, error: authError, clearError } = useAuth();

  const [phone, setPhone] = useState('+919877770001');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const displayError = localError || authError;

  const handleSendOtp = async () => {
    setLocalError(null);
    clearError();

    const validation = formatIndianPhoneNumber(phone);
    if (!validation.valid) {
      setLocalError(validation.error || 'Invalid Indian phone number');
      return;
    }

    setSubmitting(true);
    const res = await requestOtp(validation.formatted);
    setSubmitting(false);

    if (res.success) {
      setOtpSent(true);
    } else {
      setLocalError(res.message);
    }
  };

  const handleVerifyOtp = async () => {
    setLocalError(null);
    clearError();

    if (!/^\d{6}$/.test(otp.trim())) {
      setLocalError('Please enter the 6-digit code received on SMS');
      return;
    }

    setSubmitting(true);
    const res = await loginWithOtp(phone, otp.trim());
    setSubmitting(false);

    if (res.success) {
      onSuccess?.();
    } else {
      setLocalError(res.message || 'Verification failed. Please try again.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.inner}
      >
        <View style={styles.header}>
          <Text style={styles.brandTitle}>SCHOOLRIDE</Text>
          <Text style={styles.brandSubtitle}>Transportation & Intelligence Platform</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Mobile Authentication</Text>
          <Text style={styles.cardDesc}>
            Enter your registered Indian phone number. Your authorized roles (Driver, Attendant, or Parent)
            will be securely verified by the school system upon login.
          </Text>

          {displayError && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {displayError}</Text>
            </View>
          )}

          {!otpSent ? (
            <View style={styles.form}>
              <Text style={styles.label}>Mobile Number (E.164 with +91)</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={(text) => {
                  setPhone(text);
                  if (localError) setLocalError(null);
                }}
                placeholder="+919876543210"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
                autoCapitalize="none"
                editable={!submitting && !isLoading}
              />
              <BigButton
                title={submitting || isLoading ? 'Sending Passcode...' : 'Send Verification SMS'}
                onPress={handleSendOtp}
                loading={submitting || isLoading}
              />
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>Enter 6-Digit Passcode</Text>
              <TextInput
                style={[styles.input, styles.otpInput]}
                value={otp}
                onChangeText={(text) => {
                  setOtp(text);
                  if (localError) setLocalError(null);
                }}
                placeholder="••••••"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
                editable={!submitting && !isLoading}
              />
              <BigButton
                title={submitting || isLoading ? 'Verifying...' : 'Verify & Enter Terminal'}
                onPress={handleVerifyOtp}
                loading={submitting || isLoading}
              />
              <BigButton
                title="Change Phone Number"
                variant="secondary"
                onPress={() => {
                  setOtpSent(false);
                  setOtp('');
                  setLocalError(null);
                }}
                disabled={submitting || isLoading}
              />
            </View>
          )}

          {onUseShiftPin && (
            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Authorized fleet driver tablet?</Text>
              <BigButton
                title="Unlock with 4-Digit Shift PIN"
                variant="secondary"
                onPress={onUseShiftPin}
                disabled={submitting || isLoading}
              />
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  brandTitle: {
    ...typography.variants.brandHeader,
    color: colors.primary,
  },
  brandSubtitle: {
    fontSize: typography.fontSize.bodySm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    fontWeight: typography.fontWeight.medium,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    ...typography.variants.cardTitle,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  cardDesc: {
    fontSize: typography.fontSize.caption,
    lineHeight: typography.lineHeight.caption + 4,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  form: {
    marginTop: spacing.xs,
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
  otpInput: {
    ...typography.variants.otpInput,
    height: layout.inputHeight + 8,
  },
  errorBox: {
    backgroundColor: colors.dangerBackground,
    padding: spacing.md,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  errorText: {
    color: colors.dangerLight,
    fontSize: typography.fontSize.bodySm,
    fontWeight: typography.fontWeight.semibold,
  },
  footerRow: {
    marginTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.lg,
  },
  footerText: {
    color: colors.textMuted,
    fontSize: typography.fontSize.caption + 1,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
});
