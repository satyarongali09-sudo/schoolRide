/**
 * SchoolRide Login Screen — Golden Sunrise Campus + Schoolbell Chalkboard UI
 * Combines Photo 1 atmospheric hero composition & crisp hairline inputs,
 * Photo 2 golden sunrise school campus backdrop, Photo 3 Schoolbell typography,
 * Swiggy/Zomato-grade frictionless OTP flow, and an animated Parent | Driver | Attendant sliding bar.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Text, TextInput } from '../../components/ChalkText';
import { useAuth } from '../../hooks/useAuth';
import { permissionsService } from '../../services/permissions.service';
import type { OtpDeliveryChannel } from '../../services/auth.service';
import { colors, radii, spacing } from '../../theme';
import { formatIndianPhoneNumber } from '../../utilities/formatters';
import type { MobileRole } from '../../types';

interface PhoneOtpScreenProps {
  onSuccess?: () => void;
  onUseShiftPin?: () => void;
}

type RoleTab = MobileRole;
type FormMode = 'MOBILE_OTP' | 'DRIVER_PIN' | 'EMAIL_PASSWORD' | 'EMAIL_OTP';

const ROLE_TABS: Array<{ key: RoleTab; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = [
  { key: 'PARENT', label: 'Parent', icon: 'people-outline' },
  { key: 'DRIVER', label: 'Driver', icon: 'bus-outline' },
  { key: 'ATTENDANT', label: 'Attendant', icon: 'clipboard-outline' },
];

const ROLE_DEFAULTS: Record<RoleTab, { phone: string; email: string; tagline: string }> = {
  PARENT: {
    phone: '+919876543210',
    email: 'parent@schoolride.in',
    tagline: 'Track your child safely from sunrise to school',
  },
  DRIVER: {
    phone: '+919877770001',
    email: 'driver@schoolride.in',
    tagline: 'Morning shift check-in & live bus GPS cabin',
  },
  ATTENDANT: {
    phone: '+919877770002',
    email: 'attendant@schoolride.in',
    tagline: 'Curbside boarding & safe student custody release',
  },
};

export const PhoneOtpScreen: React.FC<PhoneOtpScreenProps> = ({ onSuccess, onUseShiftPin }) => {
  const {
    requestOtp,
    loginWithOtp,
    requestEmailOtp,
    requestPasswordReset,
    loginWithEmailOtp,
    loginWithEmail,
    loginWithShiftPin,
    loginDemoRole,
    isLoading,
    error: authError,
    clearError,
  } = useAuth();

  const [selectedRole, setSelectedRole] = useState<RoleTab>('PARENT');
  const [formMode, setFormMode] = useState<FormMode>('MOBILE_OTP');
  // BUG-019 FIX: Never prefill hardcoded demo phone numbers or emails on launch
  const [phone, setPhone] = useState('');
  const [userEditedPhone, setUserEditedPhone] = useState(false);

  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpHintCode, setOtpHintCode] = useState<string | null>(null);
  const [deliveryChannel, setDeliveryChannel] = useState<OtpDeliveryChannel | null>(null);
  // Never store plaintext OTP hints or auto-fill codes returned from server in UI
  const [accountExists, setAccountExists] = useState(true);
  const [resendTimer, setResendTimer] = useState(0);

  const [shiftPin, setShiftPin] = useState('');
  const [showPin, setShowPin] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);

  const [demoModalVisible, setDemoModalVisible] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const otpInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const [sliderWidth, setSliderWidth] = useState(0);
  const slideX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  const segmentWidth = sliderWidth > 0 ? (sliderWidth - 8) / ROLE_TABS.length : 0;

  useEffect(() => {
    if (segmentWidth <= 0) return;
    const idx = ROLE_TABS.findIndex((r) => r.key === selectedRole);
    Animated.spring(slideX, {
      toValue: idx * segmentWidth,
      stiffness: 260,
      damping: 24,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
  }, [selectedRole, segmentWidth, slideX]);

  const handleSliderLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && w !== sliderWidth) {
      setSliderWidth(w);
    }
  };

  const handleSelectRole = (role: RoleTab) => {
    if (role === selectedRole) return;
    Haptics.selectionAsync().catch(() => {});
    setSelectedRole(role);
    setLocalError(null);
    clearError();
    setOtpSent(false);
    setOtp('');
    setOtpHintCode(null);
    setEmailOtpSent(false);
    setEmailOtp('');
    setResetNotice(null);

    if (role === 'DRIVER') {
      setFormMode('DRIVER_PIN');
    } else {
      setFormMode('MOBILE_OTP');
    }
  };

  const displayError = localError || authError;
  const busy = submitting || isLoading;

  const handleSendOtp = async () => {
    setLocalError(null);
    clearError();

    const validation = formatIndianPhoneNumber(phone);
    if (!validation.valid) {
      setLocalError(validation.error || 'Enter a valid 10-digit Indian mobile number');
      return;
    }

    setSubmitting(true);
    await permissionsService.ensureNotificationPermission().catch(() => {});
    const res = await requestOtp(validation.formatted);
    setSubmitting(false);

    if (res.success) {
      setOtpSent(true);
      setOtp('');
      setOtpHintCode(res.isDemoOtp && res.demoOtpCode ? res.demoOtpCode : null);
      setDeliveryChannel(res.deliveryChannel || null);
      setAccountExists(res.accountExists !== false);
      setResendTimer(30);
      setTimeout(() => otpInputRef.current?.focus(), 180);
    } else {
      setLocalError(res.message);
    }
  };

  const handleVerifyOtp = async (overrideCode?: string) => {
    setLocalError(null);
    clearError();
    const code = (overrideCode ?? otp).trim();

    if (!/^\d{6}$/.test(code)) {
      setLocalError('Enter the 6-digit verification OTP code');
      return;
    }

    setSubmitting(true);
    const res = await loginWithOtp(phone, code, !accountExists ? fullName : undefined);
    setSubmitting(false);

    if (res.success) {
      onSuccess?.();
    } else {
      setLocalError(res.message || 'Verification failed. Check code and try again.');
    }
  };

  const handleDriverPinSignIn = async () => {
    setLocalError(null);
    clearError();

    const validation = formatIndianPhoneNumber(phone);
    if (!validation.valid) {
      setLocalError(validation.error || 'Enter driver mobile number (+91)');
      return;
    }
    if (!/^\d{4}$/.test(shiftPin.trim())) {
      setLocalError('Enter your 4-digit Driver Shift PIN (demo default: 1234)');
      return;
    }

    setSubmitting(true);
    const res = await loginWithShiftPin(validation.formatted, shiftPin.trim());
    setSubmitting(false);

    if (res.success) {
      onSuccess?.();
    } else {
      setLocalError(res.message || 'Incorrect mobile number or Shift PIN');
    }
  };

  const handleEmailAuthSubmit = async () => {
    setLocalError(null);
    clearError();
    setSubmitting(true);

    if (formMode === 'EMAIL_PASSWORD') {
      const res = await loginWithEmail(email, password);
      setSubmitting(false);
      if (res.success) onSuccess?.();
      else setLocalError(res.message || 'Invalid email or password');
      return;
    }

    if (!emailOtpSent) {
      const req = await requestEmailOtp(email);
      setSubmitting(false);
      if (req.success) setEmailOtpSent(true);
      else setLocalError(req.message || 'Unable to send Email OTP');
      return;
    }

    const res = await loginWithEmailOtp(email, emailOtp);
    setSubmitting(false);
    if (res.success) onSuccess?.();
    else setLocalError(res.message || 'Invalid Email OTP code');
  };

  const phoneTenDigits = phone.startsWith('+91') ? phone.slice(3) : phone.replace(/^\+?91/, '');

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <ImageBackground
        source={require('../../../assets/login-campus-bg.jpg')}
        style={styles.bgImage}
        resizeMode="cover"
      >
        {/* Multi-band Feathered Dusk Veil (BUG-018 FIX): smooth gradient transition with zero hard seam */}
        <View style={styles.scrimBand1} pointerEvents="none" />
        <View style={styles.scrimBand2} pointerEvents="none" />
        <View style={styles.scrimBand3} pointerEvents="none" />
        <View style={styles.scrimBand4} pointerEvents="none" />
        <View style={styles.scrimBand5} pointerEvents="none" />
        <View style={styles.scrimBand6} pointerEvents="none" />

        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.flex}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Photo 1 Centered Hero Brand + Golden Horizon Underline */}
              <View style={styles.heroHeader}>
                <View style={styles.busBadgeRow}>
                  <View style={styles.crestCircle}>
                    <Image
                      source={require('../../../assets/icon.png')}
                      style={styles.crestIcon}
                      resizeMode="contain"
                      accessibilityLabel="SchoolRide Bus Logo"
                    />
                  </View>
                  <View style={styles.syncChip}>
                    <View style={styles.syncDot} />
                    <Text style={styles.syncChipText}>Live School Sync</Text>
                  </View>
                </View>

                <Text style={styles.brandHeroTitle}>SCHOOLRIDE</Text>
                <View style={styles.goldRule} />
                <Text style={styles.heroTagline}>{ROLE_DEFAULTS[selectedRole].tagline}</Text>
              </View>

              {/* Animated 3-Role Sliding Pill Bar (Parent | Driver | Attendant) */}
              <View style={styles.sliderWrapper}>
                <View style={styles.sliderTrack} onLayout={handleSliderLayout}>
                  {segmentWidth > 0 && (
                    <Animated.View
                      style={[
                        styles.sliderActivePill,
                        {
                          width: segmentWidth,
                          transform: [{ translateX: slideX }],
                        },
                      ]}
                    />
                  )}
                  {ROLE_TABS.map((tab) => {
                    const active = selectedRole === tab.key;
                    return (
                      <TouchableOpacity
                        key={tab.key}
                        style={styles.sliderSegment}
                        onPress={() => handleSelectRole(tab.key)}
                        activeOpacity={0.85}
                        accessibilityRole="tab"
                        accessibilityLabel={`${tab.label} login tab`}
                        accessibilityState={{ selected: active }}
                      >
                        <Ionicons
                          name={tab.icon}
                          size={15}
                          color={active ? colors.textPrimary : '#F3F4F6'}
                        />
                        <Text style={[styles.sliderLabel, active && styles.sliderLabelActive]}>
                          {tab.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Error Banner */}
              {displayError && (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={16} color="#FECDD3" />
                  <Text style={styles.errorText}>{displayError}</Text>
                </View>
              )}

              {/* Bottom Open-Backdrop Scenic Auth Form (Photo 1 Hairline Underlines + Outlined Buttons) */}
              <View style={styles.formSection}>
                {formMode === 'MOBILE_OTP' && !otpSent && (
                  <>
                    <Text style={styles.fieldCaption}>
                      {selectedRole === 'PARENT'
                        ? 'Mobile Number (Auto OTP & New Parent Signup)'
                        : `${selectedRole.charAt(0) + selectedRole.slice(1).toLowerCase()} Mobile (+91)`}
                    </Text>

                    <View style={styles.underlineField}>
                      <Text style={styles.countryPrefix}>+91</Text>
                      <View style={styles.prefixDivider} />
                      <TextInput
                        style={styles.underlineInput}
                        value={phoneTenDigits}
                        onChangeText={(text) => {
                          setUserEditedPhone(true);
                          const digits = text.replace(/\D/g, '').slice(0, 10);
                          setPhone(`+91${digits}`);
                          if (localError) setLocalError(null);
                        }}
                        placeholder="98765 43210"
                        placeholderTextColor="rgba(255, 255, 255, 0.55)"
                        keyboardType="phone-pad"
                        maxLength={10}
                        editable={!busy}
                        accessibilityLabel="10-digit Indian mobile number"
                      />
                      <Ionicons name="call" size={19} color={colors.primary} />
                    </View>

                    <TouchableOpacity
                      style={[styles.primaryCta, busy && styles.ctaDisabled]}
                      onPress={handleSendOtp}
                      disabled={busy}
                      activeOpacity={0.88}
                      accessibilityRole="button"
                      accessibilityLabel="Continue with OTP"
                      accessibilityState={{ disabled: busy, busy }}
                    >
                      <Ionicons name="chatbubble-ellipses" size={18} color={colors.textPrimary} />
                      <Text style={styles.primaryCtaText}>
                        {busy ? 'Sending Free OTP...' : 'Continue with OTP'}
                      </Text>
                    </TouchableOpacity>

                    {/* Photo 1 Side-by-Side Minimal Outlined Action Pair */}
                    <View style={styles.pairRow}>
                      <TouchableOpacity
                        style={styles.outlineBtn}
                        onPress={() => {
                          setFormMode('EMAIL_PASSWORD');
                          setLocalError(null);
                        }}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Switch to Email Login"
                      >
                        <Text style={styles.outlineBtnText}>Email Login</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.tintedBtn}
                        onPress={() => {
                          if (selectedRole === 'DRIVER') {
                            setFormMode('DRIVER_PIN');
                          } else {
                            setAccountExists(false);
                            handleSendOtp();
                          }
                        }}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel={
                          selectedRole === 'DRIVER' ? 'Switch to Driver Shift PIN' : 'Sign Up New Parent Account'
                        }
                      >
                        <Text style={styles.tintedBtnText}>
                          {selectedRole === 'DRIVER' ? 'Shift PIN' : 'Sign Up / New'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}

                {formMode === 'MOBILE_OTP' && otpSent && (
                  <>
                    <View style={styles.otpHeaderRow}>
                      <Text style={styles.otpSubtitle}>
                        6-Digit Code sent to +91 {phoneTenDigits}
                      </Text>
                      <TouchableOpacity
                        style={styles.editNumberBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Edit mobile number"
                        onPress={() => {
                          setOtpSent(false);
                          setOtp('');
                          setOtpHintCode(null);
                          setLocalError(null);
                        }}
                      >
                        <Text style={styles.editNumberLink}>Edit</Text>
                      </TouchableOpacity>
                    </View>

                    {otpHintCode && (
                      <View style={styles.notifHintBar}>
                        <Ionicons name="notifications" size={17} color="#A7F3D0" />
                        <Text style={styles.notifHintText} numberOfLines={1}>
                          {deliveryChannel === 'FREE_SMS_TEXTBELT' ? 'SMS' : 'Android Notification'} OTP:{' '}
                          {otpHintCode}
                        </Text>
                        <TouchableOpacity
                          style={styles.autoFillChip}
                          accessibilityRole="button"
                          accessibilityLabel="Auto-fill OTP code"
                          onPress={() => {
                            setOtp(otpHintCode);
                          }}
                        >
                          <Text style={styles.autoFillChipText}>Auto-Fill</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {!accountExists && (
                      <View style={[styles.underlineField, { marginBottom: spacing.md }]}>
                        <TextInput
                          style={styles.underlineInput}
                          value={fullName}
                          onChangeText={setFullName}
                          placeholder="Your Full Name (for School Profile)"
                          placeholderTextColor="rgba(255, 255, 255, 0.55)"
                          editable={!busy}
                        />
                        <Ionicons name="person" size={18} color={colors.primary} />
                      </View>
                    )}

                    {/* Swiggy/Zomato 6-Box Chalkboard OTP Input */}
                    <Pressable
                      style={styles.otpBoxesRow}
                      onPress={() => otpInputRef.current?.focus()}
                      accessibilityLabel="Enter 6 digit verification code"
                    >
                      {[0, 1, 2, 3, 4, 5].map((i) => {
                        const char = otp[i] || '';
                        const isCurrent = otp.length === i;
                        return (
                          <View
                            key={i}
                            style={[
                              styles.otpBox,
                              Boolean(char) && styles.otpBoxFilled,
                              isCurrent && styles.otpBoxActive,
                            ]}
                          >
                            <Text style={styles.otpBoxDigit}>{char}</Text>
                          </View>
                        );
                      })}
                      <TextInput
                        ref={otpInputRef}
                        value={otp}
                        onChangeText={(txt) => {
                          const clean = txt.replace(/\D/g, '').slice(0, 6);
                          setOtp(clean);
                          if (localError) setLocalError(null);
                        }}
                        keyboardType="number-pad"
                        maxLength={6}
                        style={styles.hiddenOtpInput}
                        editable={!busy}
                      />
                    </Pressable>

                    <TouchableOpacity
                      style={[styles.primaryCta, busy && styles.ctaDisabled]}
                      onPress={() => handleVerifyOtp()}
                      disabled={busy}
                      activeOpacity={0.88}
                      accessibilityRole="button"
                      accessibilityLabel="Verify OTP and enter"
                      accessibilityState={{ disabled: busy, busy }}
                    >
                      <Ionicons name="checkmark-circle" size={19} color={colors.textPrimary} />
                      <Text style={styles.primaryCtaText}>
                        {busy ? 'Verifying with School...' : 'Verify & Enter'}
                      </Text>
                    </TouchableOpacity>

                    <View style={styles.pairRow}>
                      <TouchableOpacity
                        style={[styles.outlineBtn, resendTimer > 0 && { opacity: 0.55 }]}
                        onPress={handleSendOtp}
                        disabled={resendTimer > 0 || busy}
                        accessibilityRole="button"
                        accessibilityLabel="Resend OTP code"
                        accessibilityState={{ disabled: resendTimer > 0 || busy }}
                      >
                        <Text style={styles.outlineBtnText}>
                          {resendTimer > 0 ? `Resend (${resendTimer}s)` : 'Resend OTP'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.outlineBtn}
                        onPress={() => {
                          setOtpSent(false);
                          setFormMode('EMAIL_PASSWORD');
                        }}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Use email login instead"
                      >
                        <Text style={styles.outlineBtnText}>Use Email</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}

                {formMode === 'DRIVER_PIN' && (
                  <>
                    <View style={styles.underlineField}>
                      <Text style={styles.countryPrefix}>+91</Text>
                      <View style={styles.prefixDivider} />
                      <TextInput
                        style={styles.underlineInput}
                        value={phoneTenDigits}
                        onChangeText={(text) => {
                          setUserEditedPhone(true);
                          const digits = text.replace(/\D/g, '').slice(0, 10);
                          setPhone(`+91${digits}`);
                          if (localError) setLocalError(null);
                        }}
                        placeholder="Driver Mobile Number"
                        placeholderTextColor="rgba(255, 255, 255, 0.55)"
                        keyboardType="phone-pad"
                        maxLength={10}
                        editable={!busy}
                        accessibilityLabel="Driver 10-digit mobile number"
                      />
                      <Ionicons name="person" size={19} color={colors.primary} />
                    </View>

                    <View style={styles.underlineField}>
                      <TextInput
                        style={styles.underlineInput}
                        value={shiftPin}
                        onChangeText={(txt) => {
                          setShiftPin(txt.replace(/\D/g, '').slice(0, 4));
                          if (localError) setLocalError(null);
                        }}
                        placeholder="4-Digit Shift PIN (e.g. 1234)"
                        placeholderTextColor="rgba(255, 255, 255, 0.55)"
                        keyboardType="number-pad"
                        maxLength={4}
                        secureTextEntry={!showPin}
                        editable={!busy}
                        accessibilityLabel="4-digit Driver Shift PIN"
                      />
                      <TouchableOpacity
                        style={styles.fieldToggleBtn}
                        onPress={() => setShowPin((v) => !v)}
                        accessibilityRole="button"
                        accessibilityLabel={showPin ? 'Hide Shift PIN' : 'Show Shift PIN'}
                      >
                        <Ionicons
                          name={showPin ? 'lock-open' : 'lock-closed'}
                          size={19}
                          color={colors.primary}
                        />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.pairRow}>
                      <TouchableOpacity
                        style={styles.outlineBtn}
                        onPress={() => {
                          setFormMode('MOBILE_OTP');
                          setOtpSent(false);
                          setLocalError(null);
                        }}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Switch to Phone OTP"
                      >
                        <Text style={styles.outlineBtnText}>Phone OTP</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.tintedBtn}
                        onPress={handleDriverPinSignIn}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Sign in with Shift PIN"
                      >
                        <Text style={styles.tintedBtnText}>
                          {busy ? 'Unlocking...' : 'Sign in'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}

                {(formMode === 'EMAIL_PASSWORD' || formMode === 'EMAIL_OTP') && (
                  <>
                    <View style={styles.underlineField}>
                      <TextInput
                        style={styles.underlineInput}
                        value={email}
                        onChangeText={(txt) => {
                          setEmail(txt);
                          if (localError) setLocalError(null);
                        }}
                        placeholder="School Email (Username)"
                        placeholderTextColor="rgba(255, 255, 255, 0.55)"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        editable={!busy}
                        accessibilityLabel="School Email"
                      />
                      <Ionicons name="person" size={19} color={colors.primary} />
                    </View>

                    {formMode === 'EMAIL_PASSWORD' ? (
                      <View style={styles.underlineField}>
                        <TextInput
                          style={styles.underlineInput}
                          value={password}
                          onChangeText={(txt) => {
                            setPassword(txt);
                            if (localError) setLocalError(null);
                          }}
                          placeholder="Password"
                          placeholderTextColor="rgba(255, 255, 255, 0.55)"
                          secureTextEntry={!showPassword}
                          editable={!busy}
                          accessibilityLabel="Password"
                        />
                        <TouchableOpacity
                          style={styles.fieldToggleBtn}
                          onPress={() => setShowPassword((v) => !v)}
                          accessibilityRole="button"
                          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                        >
                          <Ionicons
                            name={showPassword ? 'lock-open' : 'lock-closed'}
                            size={19}
                            color={colors.primary}
                          />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      emailOtpSent && (
                        <View style={styles.underlineField}>
                          <TextInput
                            style={styles.underlineInput}
                            value={emailOtp}
                            onChangeText={setEmailOtp}
                            placeholder="Enter Email OTP Code"
                            placeholderTextColor="rgba(255, 255, 255, 0.55)"
                            keyboardType="number-pad"
                            maxLength={8}
                            editable={!busy}
                            accessibilityLabel="Email OTP Code"
                          />
                          <Ionicons name="key" size={19} color={colors.primary} />
                        </View>
                      )
                    )}

                    {/* Photo 1 Two-Button Row: Phone OTP (left) | Sign in (right) */}
                    <View style={styles.pairRow}>
                      <TouchableOpacity
                        style={styles.outlineBtn}
                        onPress={() => {
                          setFormMode('MOBILE_OTP');
                          setOtpSent(false);
                          setLocalError(null);
                        }}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Switch to Phone OTP"
                      >
                        <Text style={styles.outlineBtnText}>Phone OTP</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.tintedBtn}
                        onPress={handleEmailAuthSubmit}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Sign in with email"
                      >
                        <Text style={styles.tintedBtnText}>
                          {busy
                            ? 'Signing in...'
                            : formMode === 'EMAIL_OTP' && !emailOtpSent
                              ? 'Send Code'
                              : 'Sign in'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {resetNotice ? (
                      <View style={styles.resetNoticeBox}>
                        <Ionicons name="mail-open-outline" size={14} color={colors.successLight} />
                        <Text style={styles.resetNoticeText}>{resetNotice}</Text>
                      </View>
                    ) : null}

                    <TouchableOpacity
                      style={styles.forgotLinkWrap}
                      accessibilityRole="button"
                      onPress={() => {
                        setFormMode(formMode === 'EMAIL_PASSWORD' ? 'EMAIL_OTP' : 'EMAIL_PASSWORD');
                        setEmailOtpSent(false);
                        setLocalError(null);
                        setResetNotice(null);
                      }}
                    >
                      <Text style={styles.forgotLinkText}>
                        {formMode === 'EMAIL_PASSWORD'
                          ? 'Sign in via Email OTP instead'
                          : 'Back to Email & Password'}
                      </Text>
                    </TouchableOpacity>

                    {formMode === 'EMAIL_PASSWORD' && (
                      <TouchableOpacity
                        style={styles.forgotLinkWrap}
                        accessibilityRole="button"
                        disabled={busy}
                        onPress={async () => {
                          setLocalError(null);
                          setResetNotice(null);
                          setSubmitting(true);
                          const res = await requestPasswordReset(email);
                          setSubmitting(false);
                          if (res.success) setResetNotice(res.message);
                          else setLocalError(res.message);
                        }}
                      >
                        <Text style={styles.forgotLinkText}>Forgot Password? Send Reset Link</Text>
                      </TouchableOpacity>
                    )}
                  </>
                )}

                {/* Minimal Discreet Bottom Footer */}
                <View style={styles.bottomLinksRow}>
                  <TouchableOpacity
                    style={styles.bottomLinkBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Open Offline Demo Preview"
                    onPress={() => setDemoModalVisible(true)}
                  >
                    <Text style={styles.bottomLinkText}>Offline Demo Preview</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </ImageBackground>

      {/* Sleek Bottom Sheet Modal for Offline Demo Role Preview */}
      <Modal
        visible={demoModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDemoModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setDemoModalVisible(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Interactive Offline Preview</Text>
            <Text style={styles.modalDesc}>
              Test live OpenStreetMap bus simulation, curbside boarding roster, and Driver safety lock without logging into live accounts.
            </Text>

            <View style={styles.demoRoleList}>
              <TouchableOpacity
                style={[styles.demoRoleRow, { backgroundColor: colors.successBackground, borderColor: colors.success }]}
                onPress={() => {
                  setDemoModalVisible(false);
                  loginDemoRole('PARENT');
                }}
              >
                <Ionicons name="shield-checkmark" size={20} color={colors.successLight} />
                <View style={styles.flex}>
                  <Text style={styles.demoRoleName}>Parent Portal Demo</Text>
                  <Text style={styles.demoRoleSub}>Live map ETA, QR handover pass &amp; alerts</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.successLight} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.demoRoleRow, { backgroundColor: colors.primarySoft, borderColor: colors.primaryDark }]}
                onPress={() => {
                  setDemoModalVisible(false);
                  loginDemoRole('DRIVER');
                }}
              >
                <Ionicons name="bus" size={20} color={colors.primaryContainerInk} />
                <View style={styles.flex}>
                  <Text style={styles.demoRoleName}>Driver Cabin Demo</Text>
                  <Text style={styles.demoRoleSub}>4-point audit, simulated drive &amp; geofence</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.primaryContainerInk} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.demoRoleRow, { backgroundColor: colors.infoBackground, borderColor: colors.info }]}
                onPress={() => {
                  setDemoModalVisible(false);
                  loginDemoRole('ATTENDANT');
                }}
              >
                <Ionicons name="clipboard" size={20} color={colors.infoLight} />
                <View style={styles.flex}>
                  <Text style={styles.demoRoleName}>Attendant Terminal Demo</Text>
                  <Text style={styles.demoRoleSub}>Curbside check-in, 90s timer &amp; PIN verify</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.infoLight} />
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#111827',
  },
  bgImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  scrimBand1: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 20, 34, 0.14)',
  },
  scrimBand2: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '78%',
    backgroundColor: 'rgba(15, 20, 34, 0.12)',
  },
  scrimBand3: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '66%',
    backgroundColor: 'rgba(15, 20, 34, 0.14)',
  },
  scrimBand4: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
    backgroundColor: 'rgba(15, 20, 34, 0.16)',
  },
  scrimBand5: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '44%',
    backgroundColor: 'rgba(12, 16, 28, 0.18)',
  },
  scrimBand6: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '32%',
    backgroundColor: 'rgba(12, 16, 28, 0.22)',
  },
  resetNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 8,
  },
  resetNoticeText: {
    flex: 1,
    color: '#D1FAE5',
    fontSize: 12,
  },
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  heroHeader: {
    alignItems: 'center',
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
  },
  busBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  crestCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  crestIcon: {
    width: 38,
    height: 38,
  },
  syncChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(17, 24, 39, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  syncDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#34D399',
  },
  syncChipText: {
    color: '#ECFDF5',
    fontSize: 13,
  },
  brandHeroTitle: {
    fontSize: 44,
    color: '#FFFFFF',
    letterSpacing: 3.5,
    textShadowColor: 'rgba(0, 0, 0, 0.55)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  goldRule: {
    width: 184,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.primary,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  heroTagline: {
    fontSize: 15,
    color: '#F3F4F6',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  sliderWrapper: {
    marginTop: 'auto',
    marginBottom: spacing.lg,
  },
  sliderTrack: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: 'rgba(15, 23, 42, 0.64)',
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    padding: 4,
    height: 60,
    alignItems: 'center',
  },
  sliderActivePill: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    shadowColor: '#F6BD41',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
  },
  sliderSegment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    zIndex: 2,
    height: '100%',
    minHeight: 48,
  },
  sliderLabel: {
    fontSize: 14,
    color: '#F3F4F6',
  },
  sliderLabelActive: {
    color: colors.textPrimary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(190, 18, 60, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(254, 205, 211, 0.4)',
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  errorText: {
    flex: 1,
    color: '#FFF1F2',
    fontSize: 14,
  },
  formSection: {
    paddingTop: spacing.xs,
    gap: spacing.md,
  },
  fieldCaption: {
    fontSize: 14,
    color: 'rgba(243, 244, 246, 0.82)',
    marginBottom: -spacing.sm,
  },
  underlineField: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderBottomWidth: 1.5,
    borderBottomColor: 'rgba(255, 255, 255, 0.38)',
    paddingVertical: 4,
    gap: spacing.sm,
  },
  fieldToggleBtn: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  countryPrefix: {
    fontSize: 18,
    color: colors.primary,
  },
  prefixDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  underlineInput: {
    flex: 1,
    minHeight: 48,
    fontSize: 18,
    color: '#FFFFFF',
    paddingVertical: 6,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    minHeight: 50,
    marginTop: spacing.xs,
    shadowColor: '#F6BD41',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
    elevation: 4,
  },
  primaryCtaText: {
    fontSize: 18,
    color: colors.textPrimary,
  },
  ctaDisabled: {
    opacity: 0.65,
  },
  pairRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  outlineBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  outlineBtnText: {
    fontSize: 16,
    color: '#FFFFFF',
  },
  tintedBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1.2,
    borderColor: colors.primary,
    backgroundColor: 'rgba(246, 189, 65, 0.22)',
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  tintedBtnText: {
    fontSize: 16,
    color: '#FEF6DC',
  },
  otpHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  otpSubtitle: {
    fontSize: 15,
    color: '#F3F4F6',
  },
  editNumberBtn: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  editNumberLink: {
    fontSize: 15,
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  notifHintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(6, 78, 59, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.5)',
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  notifHintText: {
    flex: 1,
    fontSize: 14,
    color: '#ECFDF5',
  },
  autoFillChip: {
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  autoFillChipText: {
    fontSize: 13,
    color: '#FFFFFF',
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    position: 'relative',
    marginVertical: spacing.xs,
  },
  otpBox: {
    flex: 1,
    height: 52,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  otpBoxFilled: {
    borderColor: '#34D399',
    backgroundColor: 'rgba(6, 78, 59, 0.45)',
  },
  otpBoxActive: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  otpBoxDigit: {
    fontSize: 24,
    color: '#FFFFFF',
  },
  hiddenOtpInput: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    opacity: 0.02,
    color: 'transparent',
  },
  forgotLinkWrap: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  forgotLinkText: {
    fontSize: 14,
    color: '#E5E7EB',
    textDecorationLine: 'underline',
  },
  bottomLinksRow: {
    alignItems: 'center',
    paddingTop: 2,
  },
  bottomLinkBtn: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  bottomLinkText: {
    fontSize: 14,
    color: 'rgba(229, 231, 235, 0.85)',
    textDecorationLine: 'underline',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: 22,
    color: colors.textPrimary,
  },
  modalDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginTop: 4,
    marginBottom: spacing.lg,
  },
  demoRoleList: {
    gap: spacing.sm,
  },
  demoRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  demoRoleName: {
    fontSize: 16,
    color: colors.textPrimary,
  },
  demoRoleSub: {
    fontSize: 13,
    color: colors.textSecondary,
  },
});
