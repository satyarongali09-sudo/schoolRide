/**
 * SchoolRide Auth Navigator
 * Stack containing Phone OTP verification and Shift PIN unlock.
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { PhoneOtpScreen } from '../screens/auth/PhoneOtpScreen';
import { ShiftPinLoginScreen } from '../screens/auth/ShiftPinLoginScreen';
import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export const AuthNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      initialRouteName="PhoneOtp"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#090d16' },
      }}
    >
      <Stack.Screen name="PhoneOtp">
        {({ navigation }) => (
          <PhoneOtpScreen
            onUseShiftPin={() => navigation.navigate('ShiftPinLogin')}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="ShiftPinLogin">
        {({ navigation }) => (
          <ShiftPinLoginScreen
            onBackToPhoneOtp={() => navigation.navigate('PhoneOtp')}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
