/**
 * SchoolRide Attendant Navigator
 * Stack containing Attendant Home and Stop Roster screens.
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../hooks/useAuth';
import { AttendantHomeScreen } from '../screens/attendant/AttendantHomeScreen';
import { StopRosterScreen } from '../screens/attendant/StopRosterScreen';
import type { AttendantStackParamList } from './types';

const Stack = createNativeStackNavigator<AttendantStackParamList>();

interface AttendantNavigatorProps {
  onRoleSwitch?: () => void;
}

export const AttendantNavigator: React.FC<AttendantNavigatorProps> = ({ onRoleSwitch }) => {
  const { logout, hasMultipleRoles } = useAuth();

  return (
    <Stack.Navigator
      initialRouteName="AttendantHome"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#090d16' },
      }}
    >
      <Stack.Screen name="AttendantHome">
        {({ navigation }) => (
          <AttendantHomeScreen
            onOpenRoster={() => navigation.navigate('StopRoster')}
            onLogout={logout}
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="StopRoster">
        {({ navigation }) => (
          <StopRosterScreen
            onBackToHome={() => navigation.navigate('AttendantHome')}
            onLogout={logout}
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
