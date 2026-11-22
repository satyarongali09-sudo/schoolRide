/**
 * SchoolRide Driver Navigator
 * Stack containing Driver Home, Pre-Trip Checklist, Active Trip, and Trip Summary.
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../hooks/useAuth';
import { DriverHomeScreen } from '../screens/driver/DriverHomeScreen';
import { PreTripChecklistScreen } from '../screens/driver/PreTripChecklistScreen';
import { ActiveTripScreen } from '../screens/driver/ActiveTripScreen';
import { TripSummaryScreen } from '../screens/driver/TripSummaryScreen';
import type { DriverStackParamList } from './types';

const Stack = createNativeStackNavigator<DriverStackParamList>();

interface DriverNavigatorProps {
  onRoleSwitch?: () => void;
}

export const DriverNavigator: React.FC<DriverNavigatorProps> = ({ onRoleSwitch }) => {
  const { logout, hasMultipleRoles } = useAuth();

  return (
    <Stack.Navigator
      initialRouteName="DriverHome"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#090d16' },
      }}
    >
      <Stack.Screen name="DriverHome">
        {({ navigation }) => (
          <DriverHomeScreen
            onStartPreTrip={() => navigation.navigate('PreTripChecklist')}
            onBeginTrip={() => navigation.navigate('ActiveTrip')}
            onLogout={logout}
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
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
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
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
    </Stack.Navigator>
  );
};
