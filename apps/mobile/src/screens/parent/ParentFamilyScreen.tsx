/**
 * SchoolRide Parent Family & Support Hub Screen
 * Houses student profile details, authorized pickup guardians, temporary stop change requests,
 * SRT child linking, and 1-tap school transport helpdesk.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '../../components/ChalkText';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { parentService } from '../../services/parent.service';
import { freeApisService } from '../../services/free-apis.service';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { colors, radii, spacing, typography } from '../../theme';
import { haversineDistanceMeters } from '../../utilities/geo';
import { formatIndianPhoneNumber, formatSqlTime } from '../../utilities/formatters';
import type {
  AuthorizedPickupPerson,
  EmergencyContact,
  ParentChildView,
  TemporaryStopChangeRequest,
} from '../../types';

interface ParentFamilyScreenProps {
  onOpenProfile: () => void;
  onLogout: () => void;
  onRoleSwitch?: () => void;
}

export const ParentFamilyScreen: React.FC<ParentFamilyScreenProps> = ({
  onOpenProfile,
  onLogout,
  onRoleSwitch,
}) => {
  const { user, membership, hasMultipleRoles, isDemoMode, refreshMembership } = useAuth();
  const [children, setChildren] = useState<ParentChildView[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [guardians, setGuardians] = useState<AuthorizedPickupPerson[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [stopChanges, setStopChanges] = useState<TemporaryStopChangeRequest[]>([]);

  const [showAddEmergency, setShowAddEmergency] = useState(false);
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('+91');
  const [ecRelation, setEcRelation] = useState('Grandparent');

  const [showAddGuardian, setShowAddGuardian] = useState(false);
  const [gName, setGName] = useState('');
  const [gPhone, setGPhone] = useState('+91');
  const [gRelation, setGRelation] = useState('Grandparent');

  const [showStopChange, setShowStopChange] = useState(false);
  const [selectedTargetStopId, setSelectedTargetStopId] = useState<string>('');
  const [landmarkQuery, setLandmarkQuery] = useState('');
  const [searchingLandmark, setSearchingLandmark] = useState(false);
  const [landmarkMatch, setLandmarkMatch] = useState<{
    displayName: string;
    latitude: number;
    longitude: number;
  } | null>(null);

  const [showClaimChild, setShowClaimChild] = useState(false);
  const [claimAdm, setClaimAdm] = useState('');
  const [claimToken, setClaimToken] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    const rows = await parentService.getMyChildren(user.id);
    setChildren(rows);
    const active = rows[selectedIndex] || rows[0];
    if (active) {
      const [gList, ecList, scList] = await Promise.all([
        parentService.getAuthorizedPickups(active.studentId),
        parentService.getEmergencyContacts(active.studentId),
        parentService.getTempStopChanges(active.studentId),
      ]);
      setGuardians(gList);
      setEmergencyContacts(ecList);
      setStopChanges(scList);
    }
  }, [user, selectedIndex]);

  useEffect(() => {
    load();
  }, [load]);

  const activeChild = children[selectedIndex] || children[0] || null;
  const routeStops = activeChild?.activeTrip?.stops || [];

  const handleAddGuardian = async () => {
    if (!activeChild || !membership?.guardian?.id) return;
    if (!gName.trim()) {
      Alert.alert('Missing Name', 'Please enter the guardian full name.');
      return;
    }
    const phoneCheck = formatIndianPhoneNumber(gPhone);
    if (!phoneCheck.valid) {
      Alert.alert('Invalid Mobile', phoneCheck.error || 'Enter a valid 10-digit Indian phone number.');
      return;
    }

    const res = await parentService.addAuthorizedPickup({
      studentId: activeChild.studentId,
      guardianId: membership.guardian.id,
      fullName: gName.trim(),
      phoneNumber: phoneCheck.formatted,
      relationshipDescription: gRelation.trim() || 'Family Member',
    });

    if (res.success) {
      setGName('');
      setGPhone('+91');
      setShowAddGuardian(false);
      await load();
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleStopChange = async () => {
    if (!activeChild || !membership?.guardian?.id || !activeChild.assignedStopId) return;
    const target = routeStops.find((s) => s.id === selectedTargetStopId);
    if (!target) {
      Alert.alert('Select Stop', 'Choose an alternative stop along the same bus route.');
      return;
    }

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const res = await parentService.requestTempStopChange({
      studentId: activeChild.studentId,
      guardianId: membership.guardian.id,
      effectiveDate: tomorrow.toISOString().split('T')[0],
      session: 'MORNING',
      originalStopId: activeChild.assignedStopId,
      targetStopId: target.id,
      targetStopName: target.stopName,
    });

    Alert.alert(res.success ? 'Request Sent' : 'Rejected', res.message);
    if (res.success) {
      setShowStopChange(false);
      await load();
    }
  };

  const handleSearchLandmark = async () => {
    if (landmarkQuery.trim().length < 3) {
      Alert.alert('Enter Place', 'Type at least 3 characters (e.g. Madhapur or Jubilee Hills).');
      return;
    }
    setSearchingLandmark(true);
    const hits = await freeApisService.searchAddressNominatim(landmarkQuery.trim());
    setSearchingLandmark(false);
    if (hits.length === 0) {
      Alert.alert('No Place Found', 'Try a nearby landmark or area name.');
      return;
    }
    setLandmarkMatch(hits[0]);
  };

  const handleAddEmergencyContact = async () => {
    if (!activeChild) return;
    if (!ecName.trim()) {
      Alert.alert('Missing Name', 'Enter the emergency contact name.');
      return;
    }
    const phoneCheck = formatIndianPhoneNumber(ecPhone);
    if (!phoneCheck.valid) {
      Alert.alert('Invalid Mobile', phoneCheck.error || 'Enter a valid 10-digit Indian phone number.');
      return;
    }
    const res = await parentService.addEmergencyContact({
      studentId: activeChild.studentId,
      contactName: ecName.trim(),
      phoneNumber: phoneCheck.formatted,
      relationshipDescription: ecRelation.trim() || 'Emergency Contact',
    });
    if (res.success) {
      setEcName('');
      setEcPhone('+91');
      setShowAddEmergency(false);
      await load();
    } else {
      Alert.alert('Error', res.message);
    }
  };

  const handleClaimAnotherChild = async () => {
    const res = await parentService.claimStudentWithSrt(claimAdm, claimToken);
    Alert.alert(res.success ? 'Child Linked' : 'Failed', res.message);
    if (res.success) {
      setClaimAdm('');
      setClaimToken('');
      setShowClaimChild(false);
      await refreshMembership();
      await load();
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header
        title="Family & Custody"
        subtitle={activeChild?.schoolName || 'Students & Guardians'}
        role="PARENT"
        isDemoMode={isDemoMode}
        onOpenProfile={onOpenProfile}
        onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
        onLogout={onLogout}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {children.length > 1 && (
          <View style={styles.pillRow}>
            {children.map((c, idx) => (
              <TouchableOpacity
                key={c.studentId}
                style={[styles.childChip, idx === selectedIndex && styles.childChipActive]}
                onPress={() => setSelectedIndex(idx)}
              >
                <Text style={[styles.childChipText, idx === selectedIndex && styles.childChipTextActive]}>
                  {c.firstName}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Student Transport Profile */}
        {activeChild && (
          <View style={styles.card}>
            <View style={styles.studentTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{activeChild.firstName.charAt(0)}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.studentName}>{activeChild.fullName}</Text>
                <Text style={styles.studentMeta}>
                  {activeChild.grade}-{activeChild.section} • Adm {activeChild.admissionNumber}
                </Text>
              </View>
            </View>

            <View style={styles.infoGrid}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Assigned Route</Text>
                <Text style={styles.infoVal}>{activeChild.routeName}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Pickup Stop</Text>
                <Text style={styles.infoVal}>
                  #{activeChild.assignedStopSequence} {activeChild.assignedStopName}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Planned Time</Text>
                <Text style={styles.infoVal}>{formatSqlTime(activeChild.plannedArrivalTime)}</Text>
              </View>
            </View>

            <BigButton
              title={showStopChange ? 'Close Stop Change' : 'Request Temporary Stop Change'}
              icon="swap-horizontal-outline"
              variant="secondary"
              compact
              onPress={() => setShowStopChange((v) => !v)}
            />

            {showStopChange && (
              <View style={styles.subBox}>
                <Text style={styles.subTitle}>Find Nearest Stop by Address (Nominatim)</Text>
                <View style={styles.searchRow}>
                  <TextInput
                    style={[styles.input, styles.flex]}
                    value={landmarkQuery}
                    onChangeText={setLandmarkQuery}
                    placeholder="e.g. Jubilee Hills Checkpost"
                    placeholderTextColor={colors.textMuted}
                  />
                  <TouchableOpacity
                    style={styles.searchBtn}
                    onPress={handleSearchLandmark}
                    disabled={searchingLandmark}
                  >
                    <Ionicons name="search" size={18} color={colors.textInverse} />
                  </TouchableOpacity>
                </View>
                {landmarkMatch && (
                  <Text style={styles.landmarkHint} numberOfLines={2}>
                    Near: {landmarkMatch.displayName}
                  </Text>
                )}

                <Text style={styles.subTitle}>Choose Alternative Stop on Same Route</Text>
                {routeStops
                  .filter((s) => s.id !== activeChild.assignedStopId)
                  .map((s) => {
                    const distKm = landmarkMatch
                      ? (
                          haversineDistanceMeters(
                            { latitude: landmarkMatch.latitude, longitude: landmarkMatch.longitude },
                            { latitude: s.latitude, longitude: s.longitude }
                          ) / 1000
                        ).toFixed(2)
                      : null;
                    return (
                      <TouchableOpacity
                        key={s.id}
                        style={[
                          styles.stopOption,
                          selectedTargetStopId === s.id && styles.stopOptionActive,
                        ]}
                        onPress={() => setSelectedTargetStopId(s.id)}
                      >
                        <Text style={styles.stopOptionText}>
                          Stop #{s.sequenceIndex}: {s.stopName}
                          {distKm ? ` (${distKm} km away)` : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                <BigButton
                  title="Submit Stop Change for Tomorrow"
                  variant="primary"
                  compact
                  onPress={handleStopChange}
                />
              </View>
            )}

            {stopChanges.length > 0 && (
              <View style={styles.statusList}>
                {stopChanges.slice(0, 2).map((sc) => (
                  <Text key={sc.id} style={styles.statusItem}>
                    • {sc.effectiveDate} ({sc.session}): {sc.targetStopName || 'Alternate stop'} — {sc.status}
                  </Text>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Authorized Guardians */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.sectionTitle}>Authorized Pickup Guardians</Text>
            <TouchableOpacity
              style={styles.addPillBtn}
              onPress={() => setShowAddGuardian((v) => !v)}
            >
              <Text style={styles.addPillText}>{showAddGuardian ? 'Cancel' : '+ Add'}</Text>
            </TouchableOpacity>
          </View>

          {showAddGuardian && (
            <View style={styles.subBox}>
              <TextInput
                style={styles.input}
                value={gName}
                onChangeText={setGName}
                placeholder="Full Name"
                placeholderTextColor={colors.textMuted}
              />
              <TextInput
                style={styles.input}
                value={gPhone}
                onChangeText={setGPhone}
                placeholder="+919876543210"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
              />
              <TextInput
                style={styles.input}
                value={gRelation}
                onChangeText={setGRelation}
                placeholder="Relationship (e.g. Aunt)"
                placeholderTextColor={colors.textMuted}
              />
              <BigButton title="Save Authorized Guardian" variant="success" compact onPress={handleAddGuardian} />
            </View>
          )}

          {guardians.length === 0 ? (
            <Text style={styles.emptyText}>Only primary parents are authorized to collect.</Text>
          ) : (
            guardians.map((g) => (
              <View key={g.id} style={styles.guardianRow}>
                <View style={styles.flex}>
                  <Text style={styles.guardianName}>{g.fullName}</Text>
                  <Text style={styles.guardianMeta}>
                    {g.relationshipDescription} • {g.phoneNumber}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    parentService.revokeAuthorizedPickup(g.id).then(() => load())
                  }
                >
                  <Ionicons name="trash-outline" size={18} color={colors.dangerLight} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* Emergency Contacts (Phone Alert Only — NO Custody Release) */}
        <View style={[styles.card, styles.emergencyCard]}>
          <View style={styles.cardHeader}>
            <Text style={styles.sectionTitle}>Emergency Contacts (Call Only)</Text>
            <TouchableOpacity
              style={styles.callOnlyAddPill}
              onPress={() => setShowAddEmergency((v) => !v)}
            >
              <Text style={styles.callOnlyAddText}>{showAddEmergency ? 'Cancel' : '+ Add'}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.emergencyNote}>
            Emergency contacts receive fallback calls only and cannot claim child custody without a parent-issued Handover PIN.
          </Text>

          {showAddEmergency && (
            <View style={styles.subBox}>
              <TextInput
                style={styles.input}
                value={ecName}
                onChangeText={setEcName}
                placeholder="Contact Name"
                placeholderTextColor={colors.textMuted}
              />
              <TextInput
                style={styles.input}
                value={ecPhone}
                onChangeText={setEcPhone}
                placeholder="+919849011223"
                placeholderTextColor={colors.textMuted}
                keyboardType="phone-pad"
              />
              <TextInput
                style={styles.input}
                value={ecRelation}
                onChangeText={setEcRelation}
                placeholder="Relation (e.g. Grandfather)"
                placeholderTextColor={colors.textMuted}
              />
              <BigButton title="Save Emergency Contact" variant="primary" compact onPress={handleAddEmergencyContact} />
            </View>
          )}

          {emergencyContacts.length === 0 ? (
            <Text style={styles.emptyText}>No emergency fallback contacts added.</Text>
          ) : (
            emergencyContacts.map((ec) => (
              <View key={ec.id} style={styles.emergencyRow}>
                <View style={styles.flex}>
                  <Text style={styles.guardianName}>{ec.contactName}</Text>
                  <Text style={styles.guardianMeta}>
                    {ec.relationshipDescription} • {ec.phoneNumber}
                  </Text>
                </View>
                <View style={styles.callOnlyPill}>
                  <Text style={styles.callOnlyText}>CALL ONLY</Text>
                </View>
                <TouchableOpacity
                  onPress={() => parentService.removeEmergencyContact(ec.id).then(() => load())}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.dangerLight} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* Link Another Child & Support */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>School Support & Child Linking</Text>
          <BigButton
            title="Call Transport Office Helpdesk"
            icon="call"
            variant="primary"
            compact
            onPress={() => Linking.openURL(`tel:${activeChild?.schoolContactPhone || '+914023114455'}`)}
          />
          <BigButton
            title={showClaimChild ? 'Hide Link Form' : 'Link Another Child (SRT Token)'}
            icon="person-add-outline"
            variant="ghost"
            compact
            onPress={() => setShowClaimChild((v) => !v)}
          />

          {showClaimChild && (
            <View style={styles.subBox}>
              <TextInput
                style={styles.input}
                value={claimAdm}
                onChangeText={setClaimAdm}
                placeholder="Admission Number (e.g. DPS-2024-0103)"
                placeholderTextColor={colors.textMuted}
              />
              <TextInput
                style={styles.input}
                value={claimToken}
                onChangeText={setClaimToken}
                placeholder="Registration Token (e.g. SRT-103-VIHAAN)"
                placeholderTextColor={colors.textMuted}
              />
              <BigButton title="Verify & Link Child" variant="success" compact onPress={handleClaimAnotherChild} />
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.huge },
  flex: { flex: 1 },
  pillRow: { flexDirection: 'row', gap: spacing.sm },
  childChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  childChipActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  childChipText: { color: colors.textSecondary, fontWeight: typography.fontWeight.bold },
  childChipTextActive: { color: colors.textOnSolid, fontWeight: typography.fontWeight.heavy },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  studentTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 20, fontWeight: typography.fontWeight.black, color: colors.textInverse },
  studentName: { fontSize: typography.fontSize.titleSm, fontWeight: typography.fontWeight.heavy, color: colors.textPrimary },
  studentMeta: { fontSize: typography.fontSize.caption + 1, color: colors.textSecondary, marginTop: 2 },
  infoGrid: { backgroundColor: colors.surfaceElevated, borderRadius: radii.md, padding: spacing.md, marginBottom: spacing.md, gap: 6 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  infoLabel: { color: colors.textMuted, fontSize: typography.fontSize.caption + 1 },
  infoVal: { color: colors.textPrimary, fontSize: typography.fontSize.caption + 1, fontWeight: typography.fontWeight.bold, flexShrink: 1, textAlign: 'right' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  sectionTitle: { ...typography.variants.cardTitle, color: colors.textPrimary, marginBottom: spacing.sm },
  linkAction: { color: colors.primaryLight, fontSize: typography.fontSize.bodySm, fontWeight: typography.fontWeight.heavy },
  addPillBtn: {
    backgroundColor: colors.lavenderBackground,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  addPillText: { color: colors.lavenderInk, fontSize: typography.fontSize.caption + 1, fontWeight: typography.fontWeight.heavy },
  emergencyCard: {
    backgroundColor: colors.dangerBackground,
    borderColor: 'rgba(224, 82, 99, 0.28)',
  },
  callOnlyAddPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(224, 82, 99, 0.28)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  callOnlyAddText: { color: colors.dangerLight, fontSize: typography.fontSize.caption + 1, fontWeight: typography.fontWeight.heavy },
  emergencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  callOnlyPill: {
    backgroundColor: colors.dangerBackground,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  callOnlyText: { color: colors.dangerLight, fontSize: 10, fontWeight: typography.fontWeight.black },
  subBox: { backgroundColor: colors.surfaceElevated, padding: spacing.md, borderRadius: radii.md, marginVertical: spacing.sm, gap: spacing.xs },
  subTitle: { color: colors.textPrimary, fontSize: typography.fontSize.bodySm, fontWeight: typography.fontWeight.bold, marginBottom: 4 },
  searchRow: { flexDirection: 'row', gap: spacing.xs + 2, marginBottom: spacing.xs },
  searchBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  landmarkHint: {
    color: colors.infoLight,
    fontSize: typography.fontSize.caption,
    fontWeight: typography.fontWeight.semibold,
    marginBottom: spacing.xs,
  },
  stopOption: { padding: 10, borderRadius: radii.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  stopOptionActive: { borderColor: colors.primary, backgroundColor: colors.warningBackground },
  stopOptionText: { color: colors.textPrimary, fontSize: typography.fontSize.bodySm, fontWeight: typography.fontWeight.semibold },
  statusList: { marginTop: spacing.sm, gap: 4 },
  statusItem: { color: colors.textSecondary, fontSize: typography.fontSize.caption + 1 },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    height: 44,
    fontSize: typography.fontSize.bodySm,
  },
  emptyText: { color: colors.textMuted, fontSize: typography.fontSize.bodySm },
  guardianRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm + 2, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  guardianName: { color: colors.textPrimary, fontSize: typography.fontSize.body, fontWeight: typography.fontWeight.bold },
  guardianMeta: { color: colors.textSecondary, fontSize: typography.fontSize.caption + 1, marginTop: 2 },
  emergencyNote: { color: colors.dangerLight, fontSize: typography.fontSize.caption + 1, marginBottom: spacing.sm, lineHeight: 17 },
});
