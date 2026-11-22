/**
 * SchoolRide Parent Navigator
 * Stack containing Parent Home and related guardian screens.
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../hooks/useAuth';
import { ParentHomeScreen } from '../screens/parent/ParentHomeScreen';
import type { ParentStackParamList } from './types';

const Stack = createNativeStackNavigator<ParentStackParamList>();

interface ParentNavigatorProps {
  onRoleSwitch?: () => void;
}

export const ParentNavigator: React.FC<ParentNavigatorProps> = ({ onRoleSwitch }) => {
  const { logout, hasMultipleRoles } = useAuth();

  return (
    <Stack.Navigator
      initialRouteName="ParentHome"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#090d16' },
      }}
    >
      <Stack.Screen name="ParentHome">
        {() => (
          <ParentHomeScreen
            onLogout={logout}
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
