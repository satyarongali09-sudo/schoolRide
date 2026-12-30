/**
 * SchoolRide Driver Navigator
 */

import React from 'react';
import { Alert } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../hooks/useAuth';
import { locationService } from '../services/location.service';
import { DriverHomeScreen } from '../screens/driver/DriverHomeScreen';
import { PreTripChecklistScreen } from '../screens/driver/PreTripChecklistScreen';
import { ActiveTripScreen } from '../screens/driver/ActiveTripScreen';
import { TripSummaryScreen } from '../screens/driver/TripSummaryScreen';
import { NotificationCenterScreen } from '../screens/shared/NotificationCenterScreen';
import { ProfileSettingsScreen } from '../screens/shared/ProfileSettingsScreen';
import { colors } from '../theme';
import type { DriverStackParamList } from './types';

const Stack = createNativeStackNavigator<DriverStackParamList>();

interface DriverNavigatorProps {
  onRoleSwitch?: () => void;
}

export const DriverNavigator: React.FC<DriverNavigatorProps> = ({ onRoleSwitch }) => {
  const { logout, hasMultipleRoles } = useAuth();

  const handleSafeRoleSwitch = hasMultipleRoles && onRoleSwitch
    ? () => {
        if (locationService.isTrackingActive()) {
          Alert.alert(
            'Active Trip Running',
            'Complete or stop your active bus route before switching roles.'
          );
          return;
        }
        onRoleSwitch();
      }
    : undefined;

  return (
    <Stack.Navigator
      initialRouteName="DriverHome"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="DriverHome">
        {({ navigation }) => (
          <DriverHomeScreen
            onStartPreTrip={() => navigation.navigate('PreTripChecklist')}
            onBeginTrip={() => navigation.navigate('ActiveTrip')}
            onOpenNotifications={() => navigation.navigate('DriverNotifications')}
            onOpenProfile={() => navigation.navigate('DriverProfile')}
            onLogout={logout}
            onRoleSwitch={handleSafeRoleSwitch}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="PreTripChecklist">
        {({ navigation }) => (
          <PreTripChecklistScreen
            onCompleted={() => navigation.navigate('DriverHome')}
            onCancel={() => navigation.navigate('DriverHome')}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="ActiveTrip">
        {({ navigation }) => (
          <ActiveTripScreen
            onCompleteTrip={() => navigation.navigate('TripSummary')}
            onLogout={logout}
            onRoleSwitch={handleSafeRoleSwitch}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="TripSummary">
        {({ navigation }) => (
          <TripSummaryScreen
            onReturnHome={() => navigation.navigate('DriverHome')}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="DriverNotifications">
        {({ navigation }) => (
          <NotificationCenterScreen onBack={() => navigation.goBack()} />
        )}
      </Stack.Screen>

      <Stack.Screen name="DriverProfile">
        {({ navigation }) => (
          <ProfileSettingsScreen
            onBack={() => navigation.goBack()}
            onRoleSwitch={handleSafeRoleSwitch}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
