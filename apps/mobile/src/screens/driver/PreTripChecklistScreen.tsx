import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, SafeAreaView } from 'react-native';
import { Header } from '../../components/Header';
import { BigButton } from '../../components/BigButton';
import { safetyIncidentService } from '../../services/safety-incident.service';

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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleToggle = (key: 'brakes' | 'exit' | 'firstAid' | 'fire') => {
    setErrorMsg(null);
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
    const res = safetyIncidentService.submitChecklist('trip-active-001');
    if (res.success) {
      Alert.alert('Safety Certified', res.message, [{ text: 'OK', onPress: onCompleted }]);
    } else {
      setErrorMsg(res.message);
    }
  };

  const allChecked = brakesChecked && emergencyExitChecked && firstAidKitChecked && fireExtinguisherChecked;

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Pre-Trip Safety Inspection" role="DRIVER" />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.title}>Mandatory Vehicle Safety Audit</Text>
          <Text style={styles.subtitle}>
            In compliance with CMVR Rule 125H and Telangana/Andhra Pradesh School Bus Safety Norms.
          </Text>

          {errorMsg && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
            </View>
          )}

          {/* Checklist Item 1: Brakes & Steering */}
          <TouchableOpacity
            style={[styles.checkItem, brakesChecked && styles.checkItemActive]}
            onPress={() => handleToggle('brakes')}
            activeOpacity={0.8}
          >
            <View style={[styles.checkbox, brakesChecked && styles.checkboxActive]}>
              <Text style={styles.checkIcon}>{brakesChecked ? '✓' : ''}</Text>
            </View>
            <View style={styles.itemTextCol}>
              <Text style={styles.itemTitle}>1. Brakes, Tyres & Steering System</Text>
              <Text style={styles.itemDesc}>Pneumatic/hydraulic pressure verified, tread depth OK, no steering play</Text>
            </View>
          </TouchableOpacity>

          {/* Checklist Item 2: Emergency Exit */}
          <TouchableOpacity
            style={[styles.checkItem, emergencyExitChecked && styles.checkItemActive]}
            onPress={() => handleToggle('exit')}
            activeOpacity={0.8}
          >
            <View style={[styles.checkbox, emergencyExitChecked && styles.checkboxActive]}>
              <Text style={styles.checkIcon}>{emergencyExitChecked ? '✓' : ''}</Text>
            </View>
            <View style={styles.itemTextCol}>
              <Text style={styles.itemTitle}>2. Emergency Exit Door & Windows</Text>
              <Text style={styles.itemDesc}>Rear emergency door latches properly, window grills secure, no obstruction</Text>
            </View>
          </TouchableOpacity>

          {/* Checklist Item 3: First Aid Kit */}
          <TouchableOpacity
            style={[styles.checkItem, firstAidKitChecked && styles.checkItemActive]}
            onPress={() => handleToggle('firstAid')}
            activeOpacity={0.8}
          >
            <View style={[styles.checkbox, firstAidKitChecked && styles.checkboxActive]}>
              <Text style={styles.checkIcon}>{firstAidKitChecked ? '✓' : ''}</Text>
            </View>
            <View style={styles.itemTextCol}>
              <Text style={styles.itemTitle}>3. First Aid Medical Kit</Text>
              <Text style={styles.itemDesc}>Antiseptic lotion, sterile bandages, burn cream, cotton unexpired & stocked</Text>
            </View>
          </TouchableOpacity>

          {/* Checklist Item 4: Fire Extinguisher */}
          <TouchableOpacity
            style={[styles.checkItem, fireExtinguisherChecked && styles.checkItemActive]}
            onPress={() => handleToggle('fire')}
            activeOpacity={0.8}
          >
            <View style={[styles.checkbox, fireExtinguisherChecked && styles.checkboxActive]}>
              <Text style={styles.checkIcon}>{fireExtinguisherChecked ? '✓' : ''}</Text>
            </View>
            <View style={styles.itemTextCol}>
              <Text style={styles.itemTitle}>4. Fire Extinguisher (ABC Type)</Text>
              <Text style={styles.itemDesc}>Pressure gauge in GREEN zone, safety pin intact, mounted near driver seat</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.actions}>
          <BigButton
            title={allChecked ? "Certify & Proceed to Shift" : "Check All Items to Certify"}
            variant={allChecked ? "success" : "primary"}
            disabled={!allChecked}
            onPress={handleCertify}
          />

          <BigButton
            title="Cancel & Return"
            variant="secondary"
            onPress={onCancel}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  scroll: {
    padding: 16,
  },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 16,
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
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#334155',
  },
  checkItemActive: {
    borderColor: '#10b981',
    backgroundColor: '#064e3b20',
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#64748b',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  checkboxActive: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  checkIcon: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  itemTextCol: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
  itemDesc: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
    lineHeight: 16,
  },
  actions: {
    marginTop: 8,
  },
});
