import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import './src/services/location/foregroundTask';
import { RootNavigator } from './src/navigation/RootNavigator';
import {
  APP_LINKING_CONFIG,
  attachNotificationTapListener,
  navigationRef,
} from './src/navigation/deepLinks';
import { usePreferencesStore } from './src/stores/usePreferencesStore';
import { colors } from './src/theme';

const LIGHT_NAV_THEME = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.textPrimary,
    border: colors.border,
    primary: colors.primaryDark,
  },
};

export default function App() {
  const hydratePreferences = usePreferencesStore((s) => s.hydratePreferences);
  const [fontsLoaded, fontError] = useFonts({
    Schoolbell: require('./assets/fonts/Schoolbell-Regular.ttf'),
  });

  useEffect(() => {
    hydratePreferences();
    return attachNotificationTapListener();
  }, [hydratePreferences]);

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.container}>
        <StatusBar style="dark" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar style="dark" />
        <NavigationContainer ref={navigationRef} linking={APP_LINKING_CONFIG} theme={LIGHT_NAV_THEME}>
          <RootNavigator />
        </NavigationContainer>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
