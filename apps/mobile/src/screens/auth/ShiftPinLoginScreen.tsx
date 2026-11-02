import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, SafeAreaView } from 'react-native';
import { authService } from '../../services/auth.service';
import { BigButton } from '../../components/BigButton';
import type { UserRole } from '../../types';

interface ShiftPinLoginScreenProps {
  onSuccess: () => void;
  onBackToPhoneOtp: () => void;
}

export const ShiftPinLoginScreen: React.FC<ShiftPinLoginScreenProps> = ({
  onSuccess,
  onBackToPhoneOtp,
}) => {
  const [phone, setPhone] = useState('+919877770001');
  const [pin, setPin] = useState('1234');
  const [role, setRole] = useState<UserRole>('DRIVER');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleVerifyPin = async () => {
    setLoading(true);
    setErrorMessage(null);
    const res = await authService.verifyShiftPin(phone, pin, role);
    setLoading(false);

    if (res.success) {
      onSuccess();
    } else {
      setErrorMessage(res.message || 'Incorrect 4-digit Shift PIN');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <Text style={styles.title}>Daily Shift Unlock</Text>
          <Text style={styles.subtitle}>Fast 4-digit PIN access for authorized fleet tablet</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.roleRow}>
            <BigButton
              title="🚌 Driver"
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

          <Text style={styles.label}>Driver Registered Phone</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />

          <Text style={styles.label}>4-Digit Shift PIN</Text>
          <TextInput
            style={[styles.input, styles.pinInput]}
            value={pin}
            onChangeText={setPin}
            placeholder="****"
            placeholderTextColor="#64748b"
            keyboardType="number-pad"
            maxLength={4}
            secureTextEntry
          />

          <BigButton
            title="Start Daily Shift"
            onPress={handleVerifyPin}
            loading={loading}
          />

          <BigButton
            title="Use Phone OTP Instead"
            variant="secondary"
            onPress={onBackToPhoneOtp}
          />
        </View>
      </View>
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
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f59e0b',
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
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
  pinInput: {
    fontSize: 28,
    textAlign: 'center',
    letterSpacing: 12,
    fontWeight: '900',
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
});
