import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Alert, SafeAreaView, KeyboardAvoidingView, Platform } from 'react-native';
import { authService } from '../../services/auth.service';
import { BigButton } from '../../components/BigButton';
import type { UserRole } from '../../types';

interface PhoneOtpScreenProps {
  onSuccess: () => void;
  onUseShiftPin: () => void;
}

export const PhoneOtpScreen: React.FC<PhoneOtpScreenProps> = ({ onSuccess, onUseShiftPin }) => {
  const [phone, setPhone] = useState('+919877770001');
  const [otp, setOtp] = useState('123456');
  const [role, setRole] = useState<UserRole>('DRIVER');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSendOtp = async () => {
    setLoading(true);
    setErrorMessage(null);
    const res = await authService.requestOtp(phone);
    setLoading(false);

    if (res.success) {
      setOtpSent(true);
    } else {
      setErrorMessage(res.message);
    }
  };

  const handleVerifyOtp = async () => {
    setLoading(true);
    setErrorMessage(null);
    const res = await authService.verifyOtp(phone, otp, role);
    setLoading(false);

    if (res.success) {
      onSuccess();
    } else {
      setErrorMessage(res.message || 'Verification failed');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.inner}>
        <View style={styles.header}>
          <Text style={styles.brandTitle}>SCHOOLRIDE</Text>
          <Text style={styles.brandSubtitle}>Driver & Attendant Operating Terminal</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Mobile Authentication</Text>
          <Text style={styles.cardDesc}>Enter registered Indian phone number to receive a secure one-time passcode.</Text>

          {/* Role selector */}
          <View style={styles.roleContainer}>
            <BigButton
              title="🚌 Driver Cabin"
              variant={role === 'DRIVER' ? 'primary' : 'secondary'}
              onPress={() => setRole('DRIVER')}
            />
            <BigButton
              title="📋 Attendant"
              variant={role === 'ATTENDANT' ? 'primary' : 'secondary'}
              onPress={() => setRole('ATTENDANT')}
            />
          </View>

          {errorMessage && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
            </View>
          )}

          {!otpSent ? (
            <View style={styles.form}>
              <Text style={styles.label}>Mobile Number (E.164 with +91)</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="+919876543210"
                placeholderTextColor="#64748b"
                keyboardType="phone-pad"
                autoCapitalize="none"
              />
              <BigButton
                title="Send Verification SMS"
                onPress={handleSendOtp}
                loading={loading}
              />
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>Enter 6-Digit OTP Code</Text>
              <TextInput
                style={[styles.input, styles.otpInput]}
                value={otp}
                onChangeText={setOtp}
                placeholder="123456"
                placeholderTextColor="#64748b"
                keyboardType="number-pad"
                maxLength={6}
              />
              <BigButton
                title="Verify & Enter Terminal"
                onPress={handleVerifyOtp}
                loading={loading}
              />
              <BigButton
                title="Change Phone Number"
                variant="secondary"
                onPress={() => setOtpSent(false)}
              />
            </View>
          )}

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Shared shift device?</Text>
            <BigButton
              title="Unlock with 4-Digit Shift PIN"
              variant="secondary"
              onPress={onUseShiftPin}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#f59e0b',
    letterSpacing: 2,
  },
  brandSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 16,
  },
  roleContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  form: {
    marginTop: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#cbd5e1',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#1e293b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#475569',
    color: '#ffffff',
    paddingHorizontal: 16,
    height: 52,
    fontSize: 16,
    fontFamily: 'monospace',
    marginBottom: 12,
  },
  otpInput: {
    letterSpacing: 8,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
  },
  errorBox: {
    backgroundColor: '#7f1d1d',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '600',
  },
  footerRow: {
    marginTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingTop: 16,
  },
  footerText: {
    color: '#64748b',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 4,
  },
});
