import React from 'react';
import { StyleSheet, Text, View, SafeAreaView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { TripLiveLocation, BoardingStatus } from '@schoolride/types';
import { TelemetryPointSchema } from '@schoolride/validators';

export default function App() {
  const sampleLocation: TripLiveLocation = {
    tripId: 'c1f7a08b-4a58-4c91-9c12-32a76f62e841',
    latitude: 17.448291,
    longitude: 78.375821,
    speedKmh: 34.2,
    heading: 180.0,
    accuracyMeters: 4.5,
    batteryPct: 88,
    isCharging: false,
    deviceTimestamp: new Date().toISOString(),
    serverReceivedAt: new Date().toISOString(),
  };

  const sampleBoardingState: BoardingStatus = 'BOARDED';

  const telemetryValidation = TelemetryPointSchema.safeParse({
    idempotencyKey: 'e5b12854-8c82-4f3b-8215-9a8b1c2d3e4f',
    latitude: sampleLocation.latitude,
    longitude: sampleLocation.longitude,
    speedKmh: sampleLocation.speedKmh,
    heading: sampleLocation.heading,
    accuracyMeters: sampleLocation.accuracyMeters,
    deviceRecordedAt: sampleLocation.deviceTimestamp,
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="auto" />
      <View style={styles.header}>
        <Text style={styles.title}>SchoolRide Mobile</Text>
        <Text style={styles.subtitle}>Driver, Attendant &amp; Parent Universal Client</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Shared Telemetry Contract</Text>
        <Text style={styles.codeText}>Trip ID: {sampleLocation.tripId.slice(0, 8)}...</Text>
        <Text style={styles.codeText}>Current Speed: {sampleLocation.speedKmh} km/h</Text>
        <Text style={styles.codeText}>Status: {sampleBoardingState}</Text>
        <Text style={[styles.statusBadge, telemetryValidation.success ? styles.badgeSuccess : styles.badgeError]}>
          Telemetry Schema: {telemetryValidation.success ? 'VALID' : 'INVALID'}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    padding: 16,
  },
  header: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    fontSize: 14,
    color: '#4b5563',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  codeText: {
    fontSize: 14,
    color: '#374151',
    marginVertical: 2,
    fontFamily: 'monospace',
  },
  statusBadge: {
    marginTop: 12,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 13,
  },
  badgeSuccess: {
    backgroundColor: '#d1fae5',
    color: '#065f46',
  },
  badgeError: {
    backgroundColor: '#fee2e2',
    color: '#991b1b',
  },
});
