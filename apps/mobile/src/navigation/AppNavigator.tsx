import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { authService } from '../services/auth.service';
import { PhoneOtpScreen } from '../screens/auth/PhoneOtpScreen';
import { ShiftPinLoginScreen } from '../screens/auth/ShiftPinLoginScreen';
import { DriverHomeScreen } from '../screens/driver/DriverHomeScreen';
import { PreTripChecklistScreen } from '../screens/driver/PreTripChecklistScreen';
import { ActiveTripScreen } from '../screens/driver/ActiveTripScreen';
import { TripSummaryScreen } from '../screens/driver/TripSummaryScreen';
import { AttendantHomeScreen } from '../screens/attendant/AttendantHomeScreen';
import { StopRosterScreen } from '../screens/attendant/StopRosterScreen';
import type { ActiveScreen } from '../types';

export const AppNavigator: React.FC = () => {
  const [currentScreen, setCurrentScreen] = useState<ActiveScreen>('PHONE_OTP');

  const session = authService.getSession();

  const handleAuthSuccess = () => {
    const updated = authService.getSession();
    if (updated?.role === 'DRIVER') {
      setCurrentScreen('DRIVER_HOME');
    } else {
      setCurrentScreen('ATTENDANT_HOME');
    }
  };

  const handleLogout = () => {
    authService.logout();
    setCurrentScreen('PHONE_OTP');
  };

  const handleRoleSwitch = () => {
    const updated = authService.getSession();
    if (updated) {
      const nextRole = updated.role === 'DRIVER' ? 'ATTENDANT' : 'DRIVER';
      authService.switchRole(nextRole);
      setCurrentScreen(nextRole === 'DRIVER' ? 'DRIVER_HOME' : 'ATTENDANT_HOME');
    }
  };

  return (
    <View style={styles.container}>
      {currentScreen === 'PHONE_OTP' && (
        <PhoneOtpScreen
          onSuccess={handleAuthSuccess}
          onUseShiftPin={() => setCurrentScreen('SHIFT_PIN')}
        />
      )}

      {currentScreen === 'SHIFT_PIN' && (
        <ShiftPinLoginScreen
          onSuccess={handleAuthSuccess}
          onBackToPhoneOtp={() => setCurrentScreen('PHONE_OTP')}
        />
      )}

      {currentScreen === 'DRIVER_HOME' && (
        <DriverHomeScreen
          onStartPreTrip={() => setCurrentScreen('PRE_TRIP_CHECKLIST')}
          onBeginTrip={() => setCurrentScreen('DRIVER_ACTIVE_TRIP')}
          onLogout={handleLogout}
          onRoleSwitch={handleRoleSwitch}
        />
      )}

      {currentScreen === 'PRE_TRIP_CHECKLIST' && (
        <PreTripChecklistScreen
          onCompleted={() => setCurrentScreen('DRIVER_HOME')}
          onCancel={() => setCurrentScreen('DRIVER_HOME')}
        />
      )}

      {currentScreen === 'DRIVER_ACTIVE_TRIP' && (
        <ActiveTripScreen
          onCompleteTrip={() => setCurrentScreen('DRIVER_TRIP_SUMMARY')}
          onLogout={handleLogout}
          onRoleSwitch={handleRoleSwitch}
        />
      )}

      {currentScreen === 'DRIVER_TRIP_SUMMARY' && (
        <TripSummaryScreen
          onReturnHome={() => setCurrentScreen('DRIVER_HOME')}
        />
      )}

      {currentScreen === 'ATTENDANT_HOME' && (
        <AttendantHomeScreen
          onOpenRoster={() => setCurrentScreen('ATTENDANT_STOP_ROSTER')}
          onLogout={handleLogout}
          onRoleSwitch={handleRoleSwitch}
        />
      )}

      {currentScreen === 'ATTENDANT_STOP_ROSTER' && (
        <StopRosterScreen
          onBackToHome={() => setCurrentScreen('ATTENDANT_HOME')}
          onLogout={handleLogout}
          onRoleSwitch={handleRoleSwitch}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
});
