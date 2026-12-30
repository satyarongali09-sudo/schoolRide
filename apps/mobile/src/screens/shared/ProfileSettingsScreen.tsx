/**
 * SchoolRide Profile, Vernacular Language, Notification Preferences & Security Settings Screen
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Linking,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { usePreferencesStore, useTranslation } from '../../stores/usePreferencesStore';
import { LANGUAGE_LABELS, type AppLanguage } from '../../i18n/translations';
import { oemBatteryService } from '../../services/oem-battery.service';
import { notificationService } from '../../services/notification.service';
import { permissionsService, type PermissionSnapshot } from '../../services/permissions.service';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { colors, radii, spacing, typography } from '../../theme';
import { displayPhoneNumber } from '../../utilities/formatters';

interface ProfileSettingsScreenProps {
  onBack?: () => void;
  onRoleSwitch?: () => void;
}

export const ProfileSettingsScreen: React.FC<ProfileSettingsScreenProps> = ({
  onBack,
  onRoleSwitch,
}) => {
  const { user, membership, activeRole, hasMultipleRoles, isDemoMode, logout } = useAuth();
  const { t } = useTranslation();
  const {
    language,
    spokenAudioCues,
    notifyApproaching,
    notifyAnnouncements,
    setLanguage,
    setSpokenAudioCues,
    setNotifyApproaching,
    setNotifyAnnouncements,
  } = usePreferencesStore();

  const [perms, setPerms] = useState<PermissionSnapshot | null>(null);
  const batteryGuide = oemBatteryService.getDeviceGuide();

  useEffect(() => {
    permissionsService.getSnapshot().then(setPerms).catch(() => {});
  }, []);

  const handleRequestPermissions = async () => {
    const updated = await permissionsService.requestAllForRole(activeRole);
    setPerms(updated);
    if (!isDemoMode && user?.id && updated.notificationsGranted) {
      await notificationService.registerDeviceToken(user.id, false);
    }
  };

  const handleSendTestAlert = async () => {
    const check = await permissionsService.ensureNotificationPermission();
    setPerms(await permissionsService.getSnapshot());
    if (!check.granted) {
      Alert.alert(
        'Notification Permission Disabled',
        'Please enable Android Notifications in App Settings to receive bus alerts.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => permissionsService.openAppSettings() },
        ]
      );
      return;
    }
    await notificationService.sendLocalNotification(
      'SchoolRide Test Alert',
      'Notifications are enabled and ready for stop arrival, boarding, and OTP messages.',
      'TRANSIT'
    );
    if (!isDemoMode) {
      notificationService
        .dispatchTripPush({
          selfTest: true,
          title: 'SchoolRide Push Check',
          body: 'Live database push channel verified on your Android device.',
          channel: 'TRANSIT',
        })
        .catch(() => {});
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title={t('profileTitle')}
        subtitle={membership?.schoolName || 'SchoolRide Account'}
        role={activeRole || 'PARENT'}
        isDemoMode={isDemoMode}
        onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <View style={styles.avatarRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(membership?.fullName || 'S').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.name}>{membership?.fullName || 'SchoolRide Member'}</Text>
              <Text style={styles.phone}>{displayPhoneNumber(membership?.phoneNumber || '')}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>School Campus</Text>
            <Text style={styles.metaVal}>{membership?.schoolName || 'DPS Madhapur Campus'}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Active Workspace</Text>
            <Text style={styles.metaVal}>{activeRole || 'N/A'}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Session Storage</Text>
            <Text style={styles.metaVal}>Android KeyStore (AES-256)</Text>
          </View>
        </View>

        {/* Vernacular Language Selector */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Ionicons name="language" size={18} color={colors.primaryLight} />
            <Text style={styles.sectionTitle}>Language / भाषा / భాష</Text>
          </View>
          <View style={styles.langRow}>
            {(['en', 'hi', 'te'] as AppLanguage[]).map((lang) => {
              const active = language === lang;
              return (
                <TouchableOpacity
                  key={lang}
                  style={[styles.langBtn, active && styles.langBtnActive]}
                  onPress={() => setLanguage(lang)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={`Language ${LANGUAGE_LABELS[lang]}`}
                >
                  <Text style={[styles.langText, active && styles.langTextActive]}>
                    {LANGUAGE_LABELS[lang]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Notification & Audio Preferences */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Ionicons name="notifications" size={18} color={colors.info} />
            <Text style={styles.sectionTitle}>{t('alertsAudio')}</Text>
          </View>

          <View style={styles.prefRow}>
            <View style={styles.flex}>
              <Text style={styles.prefTitle}>Emergency & Child Boarding (Tier 1)</Text>
              <Text style={styles.prefDesc}>Mandatory safety alerts — always enabled</Text>
            </View>
            <Switch
              value={true}
              disabled
              trackColor={{ true: colors.success }}
              accessibilityLabel="Emergency and child boarding alerts, always enabled"
            />
          </View>

          <View style={styles.prefRow}>
            <View style={styles.flex}>
              <Text style={styles.prefTitle}>Approaching Stop Alerts (500m)</Text>
              <Text style={styles.prefDesc}>Notify before bus reaches pickup stop</Text>
            </View>
            <Switch
              value={notifyApproaching}
              onValueChange={setNotifyApproaching}
              trackColor={{ false: colors.surfaceHighlight, true: colors.primary }}
              accessibilityLabel="Approaching stop alerts"
            />
          </View>

          <View style={styles.prefRow}>
            <View style={styles.flex}>
              <Text style={styles.prefTitle}>School Circulars & Notices</Text>
              <Text style={styles.prefDesc}>General transport announcements</Text>
            </View>
            <Switch
              value={notifyAnnouncements}
              onValueChange={setNotifyAnnouncements}
              trackColor={{ false: colors.surfaceHighlight, true: colors.primary }}
              accessibilityLabel="School circulars and notices"
            />
          </View>

          <View style={styles.prefRow}>
            <View style={styles.flex}>
              <Text style={styles.prefTitle}>Hands-Free Spoken Stop Cues</Text>
              <Text style={styles.prefDesc}>Voice announcements for bus drivers</Text>
            </View>
            <Switch
              value={spokenAudioCues}
              onValueChange={setSpokenAudioCues}
              trackColor={{ false: colors.surfaceHighlight, true: colors.primary }}
              accessibilityLabel="Hands-free spoken stop cues"
            />
          </View>
        </View>

        {activeRole === 'DRIVER' && (
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Ionicons name="battery-charging" size={18} color={colors.primaryLight} />
              <Text style={styles.sectionTitle}>Background GPS Battery Guide ({batteryGuide.osLabel})</Text>
            </View>
            {batteryGuide.steps.map((step, idx) => (
              <Text key={idx} style={styles.stepText}>
                {idx + 1}. {step}
              </Text>
            ))}
            <BigButton
              title="Open Android Battery Settings"
              icon="settings-outline"
              variant="secondary"
              compact
              onPress={() => oemBatteryService.openAppBatterySettings()}
            />
          </View>
        )}

        {/* Android Device Permissions & Live Alert Check */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Ionicons name="checkmark-circle" size={18} color={colors.successLight} />
            <Text style={styles.sectionTitle}>Device Permissions &amp; Alerts</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Android Notifications</Text>
            <Text style={[styles.metaVal, { color: perms?.notificationsGranted ? colors.successLight : colors.dangerLight }]}>
              {perms?.notificationsGranted ? 'Granted' : 'Disabled'}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Remote Push (FCM)</Text>
            <Text
              style={[
                styles.metaVal,
                {
                  color: notificationService.getPushRegistrationState().hasToken
                    ? colors.successLight
                    : colors.primaryLight,
                },
              ]}
            >
              {notificationService.getPushRegistrationState().hasToken
                ? 'Registered'
                : 'Local Alerts Only (FCM Pending)'}
            </Text>
          </View>
          {activeRole === 'DRIVER' && (
            <>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Precise GPS Location</Text>
                <Text style={[styles.metaVal, { color: perms?.locationForegroundGranted ? colors.successLight : colors.dangerLight }]}>
                  {perms?.locationForegroundGranted ? 'Granted' : 'Needed'}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Background GPS</Text>
                <Text style={[styles.metaVal, { color: perms?.locationBackgroundGranted ? colors.successLight : colors.primaryLight }]}>
                  {perms?.locationBackgroundGranted ? 'Granted' : 'While In Use Only'}
                </Text>
              </View>
            </>
          )}
          <View style={styles.permBtnRow}>
            <View style={styles.flex}>
              <BigButton
                title="Grant Permissions"
                icon="shield-checkmark-outline"
                variant="secondary"
                compact
                onPress={handleRequestPermissions}
              />
            </View>
            <View style={styles.flex}>
              <BigButton
                title="Test Alert"
                icon="notifications-outline"
                variant="primary"
                compact
                onPress={handleSendTestAlert}
              />
            </View>
          </View>
          <BigButton
            title="Open Android App Settings"
            icon="settings-outline"
            variant="ghost"
            compact
            onPress={() => permissionsService.openAppSettings()}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Ionicons name="shield-checkmark" size={18} color={colors.successLight} />
            <Text style={styles.sectionTitle}>{t('safetyPrivacy')}</Text>
          </View>
          <Text style={styles.stepText}>
            • Location permissions are requested exclusively for active Driver transit routes.
          </Text>
          <Text style={styles.stepText}>
            • Parent phone numbers are masked from crew rosters and protected under DPDP Act 2023.
          </Text>
          <BigButton
            title="Call School Transport Desk"
            icon="call-outline"
            variant="ghost"
            compact
            onPress={() => Linking.openURL('tel:+914023114455')}
          />
        </View>

        {hasMultipleRoles && onRoleSwitch && (
          <BigButton
            title="Switch Verified Role"
            icon="swap-horizontal"
            variant="secondary"
            onPress={onRoleSwitch}
          />
        )}

        <BigButton
          title={t('signOut')}
          icon="log-out-outline"
          variant="danger"
          onPress={logout}
        />

        {onBack && (
          <BigButton
            title={t('backToHome')}
            icon="arrow-back-outline"
            variant="ghost"
            compact
            onPress={onBack}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.huge },
  flex: { flex: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 22, fontWeight: typography.fontWeight.black, color: colors.textInverse },
  name: { fontSize: typography.fontSize.title, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  phone: { fontSize: typography.fontSize.bodySm, color: colors.textSecondary, fontFamily: typography.fontFamily.mono, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.borderSubtle, marginVertical: spacing.md },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  metaLabel: { fontSize: typography.fontSize.bodySm, color: colors.textMuted },
  metaVal: { fontSize: typography.fontSize.bodySm, color: colors.textPrimary, fontWeight: typography.fontWeight.bold },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm },
  sectionTitle: { fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  langRow: { gap: spacing.sm },
  langBtn: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  langBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  langText: { color: colors.textSecondary, fontSize: typography.fontSize.bodySm, fontWeight: typography.fontWeight.bold },
  langTextActive: { color: colors.textInverse, fontWeight: typography.fontWeight.black },
  prefRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  prefTitle: { color: colors.textPrimary, fontSize: typography.fontSize.bodySm, fontWeight: typography.fontWeight.bold },
  prefDesc: { color: colors.textMuted, fontSize: typography.fontSize.caption, marginTop: 1 },
  stepText: { fontSize: typography.fontSize.bodySm, color: colors.textSecondary, lineHeight: 20, marginBottom: 6 },
  permBtnRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.xs },
});
