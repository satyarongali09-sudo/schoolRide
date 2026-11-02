import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import { safetyIncidentService } from '../../services/safety-incident.service';
import { BigButton } from '../../components/BigButton';

interface IncidentReportModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type IncidentCategory = 'MEDICAL' | 'BEHAVIORAL' | 'MECHANICAL' | 'TRAFFIC_DELAY';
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

    safetyIncidentService.reportIncident('trip-active-001', category, severity, description.trim());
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
            <Text style={styles.badge}>⚠️ OPERATIONAL INCIDENT DISPATCH</Text>
            <Text style={styles.title}>Log Safety or Transit Exception</Text>

            {errorMsg && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>⚠️ {errorMsg}</Text>
              </View>
            )}

            {/* Category Select */}
            <Text style={styles.label}>Incident Classification</Text>
            <View style={styles.pillGrid}>
              {(['TRAFFIC_DELAY', 'BEHAVIORAL', 'MEDICAL', 'MECHANICAL'] as IncidentCategory[]).map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.pill, category === cat && styles.pillActive]}
                  onPress={() => setCategory(cat)}
                >
                  <Text style={[styles.pillText, category === cat && styles.pillTextActive]}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Severity Select */}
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
                  <Text style={[styles.pillText, severity === sev && styles.pillTextActive]}>{sev}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Incident Details / Narrative</Text>
            <TextInput
              style={styles.textArea}
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Heavy road construction on Road No. 36 causing 15 min delay."
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={4}
            />

            <BigButton
              title="Broadcast Incident to School TOCC"
              variant="danger"
              onPress={handleSubmit}
            />

            <BigButton
              title="Dismiss"
              variant="secondary"
              onPress={onClose}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
    maxHeight: '85%',
  },
  badge: {
    fontSize: 10,
    fontWeight: '900',
    color: '#f59e0b',
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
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
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#cbd5e1',
    marginBottom: 8,
    marginTop: 6,
  },
  pillGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  pill: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#475569',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  pillActive: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  pillCritical: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  pillText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
  },
  pillTextActive: {
    color: '#090d16',
    fontWeight: '900',
  },
  textArea: {
    backgroundColor: '#1e293b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#475569',
    color: '#ffffff',
    padding: 12,
    fontSize: 14,
    minHeight: 88,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
});
