/**
 * SchoolRide Attendant Navigator
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../hooks/useAuth';
import { AttendantHomeScreen } from '../screens/attendant/AttendantHomeScreen';
import { StopRosterScreen } from '../screens/attendant/StopRosterScreen';
import { UnresolvedExceptionsScreen } from '../screens/attendant/UnresolvedExceptionsScreen';
import { NotificationCenterScreen } from '../screens/shared/NotificationCenterScreen';
import { ProfileSettingsScreen } from '../screens/shared/ProfileSettingsScreen';
import { colors } from '../theme';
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
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="AttendantHome">
        {({ navigation }) => (
          <AttendantHomeScreen
            onOpenRoster={() => navigation.navigate('StopRoster')}
            onOpenExceptions={() => navigation.navigate('UnresolvedExceptions')}
            onOpenNotifications={() => navigation.navigate('AttendantNotifications')}
            onOpenProfile={() => navigation.navigate('AttendantProfile')}
            onLogout={logout}
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="StopRoster">
        {({ navigation }) => (
          <StopRosterScreen
            onBackToHome={() => navigation.navigate('AttendantHome')}
            onOpenExceptions={() => navigation.navigate('UnresolvedExceptions')}
            onLogout={logout}
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="UnresolvedExceptions">
        {({ navigation }) => (
          <UnresolvedExceptionsScreen onDone={() => navigation.goBack()} />
        )}
      </Stack.Screen>

      <Stack.Screen name="AttendantNotifications">
        {({ navigation }) => (
          <NotificationCenterScreen onBack={() => navigation.goBack()} />
        )}
      </Stack.Screen>

      <Stack.Screen name="AttendantProfile">
        {({ navigation }) => (
          <ProfileSettingsScreen
            onBack={() => navigation.goBack()}
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
