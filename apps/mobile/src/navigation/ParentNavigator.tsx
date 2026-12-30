/**
 * SchoolRide Parent Navigator
 * 4-tab bottom navigation (Home, Live Map, Alerts, Family) + focused modal/detail screens.
 */

import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../stores/usePreferencesStore';
import { parentService } from '../services/parent.service';
import { notificationService } from '../services/notification.service';
import { demoBusService } from '../services/demo-bus.service';
import { ParentHomeScreen } from '../screens/parent/ParentHomeScreen';
import { ParentLiveMapScreen } from '../screens/parent/ParentLiveMapScreen';
import { ParentAbsenceScreen } from '../screens/parent/ParentAbsenceScreen';
import { ParentHandoverPinScreen } from '../screens/parent/ParentHandoverPinScreen';
import { ParentFamilyScreen } from '../screens/parent/ParentFamilyScreen';
import { NotificationCenterScreen } from '../screens/shared/NotificationCenterScreen';
import { ProfileSettingsScreen } from '../screens/shared/ProfileSettingsScreen';
import { colors } from '../theme';
import type { ParentStackParamList, ParentTabParamList } from './types';

const Tab = createBottomTabNavigator<ParentTabParamList>();
const Stack = createNativeStackNavigator<ParentStackParamList>();

interface ParentNavigatorProps {
  onRoleSwitch?: () => void;
}

const ParentTabs: React.FC<{ onRoleSwitch?: () => void }> = ({ onRoleSwitch }) => {
  const { user, logout, hasMultipleRoles, isDemoMode } = useAuth();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 10);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    if (!user?.id) return;
    parentService.getNotifications(user.id).then((list) => {
      if (active) setUnreadCount(list.filter((n) => !n.isRead).length);
    });

    const unsubRealtime = notificationService.addRealtimeListener(() => {
      setUnreadCount((c) => c + 1);
    });
    const unsubDemo = isDemoMode
      ? demoBusService.subscribe(() => {
          setUnreadCount(demoBusService.getNotifications().filter((n) => !n.isRead).length);
        })
      : () => {};

    return () => {
      active = false;
      unsubRealtime();
      unsubDemo();
    };
  }, [user?.id, isDemoMode]);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 60 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
          elevation: 8,
          shadowColor: '#1F2937',
          shadowOpacity: 0.06,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: -2 },
        },
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarIconStyle: { width: 56, height: 32 },
        tabBarLabelStyle: { fontFamily: 'Schoolbell', fontSize: 12, fontWeight: '400' },
        tabBarIcon: ({ focused, color, size }) => {
          const iconMap: Record<keyof ParentTabParamList, React.ComponentProps<typeof Ionicons>['name']> = {
            ParentHomeTab: focused ? 'home' : 'home-outline',
            ParentLiveMapTab: focused ? 'map' : 'map-outline',
            ParentAlertsTab: focused ? 'notifications' : 'notifications-outline',
            ParentFamilyTab: focused ? 'people' : 'people-outline',
          };
          return (
            <View
              style={{
                width: 52,
                height: 30,
                borderRadius: 999,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: focused ? colors.primarySoft : 'transparent',
              }}
            >
              <Ionicons
                name={iconMap[route.name]}
                size={size}
                color={focused ? colors.primaryContainerInk : color}
              />
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="ParentHomeTab" options={{ title: t('tabHome') }}>
        {({ navigation }) => (
          <ParentHomeScreen
            onOpenLiveMap={(studentId) =>
              navigation.getParent()?.navigate('ParentLiveMap', { studentId })
            }
            onOpenAbsence={(studentId) =>
              navigation.getParent()?.navigate('ParentAbsence', { studentId })
            }
            onOpenHandoverPin={(studentId) =>
              navigation.getParent()?.navigate('ParentHandoverPin', { studentId })
            }
            onOpenNotifications={() => navigation.navigate('ParentAlertsTab')}
            onOpenProfile={() => navigation.getParent()?.navigate('ParentProfile')}
            onLogout={logout}
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
          />
        )}
      </Tab.Screen>

      <Tab.Screen name="ParentLiveMapTab" options={{ title: t('tabLiveMap') }}>
        {() => <ParentLiveMapScreen />}
      </Tab.Screen>

      <Tab.Screen
        name="ParentAlertsTab"
        options={{
          title: t('tabAlerts'),
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.danger,
            color: colors.textOnSolid,
            fontSize: 10,
            fontWeight: '800',
          },
        }}
      >
        {() => <NotificationCenterScreen />}
      </Tab.Screen>

      <Tab.Screen name="ParentFamilyTab" options={{ title: t('tabFamily') }}>
        {({ navigation }) => (
          <ParentFamilyScreen
            onOpenProfile={() => navigation.getParent()?.navigate('ParentProfile')}
            onLogout={logout}
            onRoleSwitch={hasMultipleRoles ? onRoleSwitch : undefined}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
};

export const ParentNavigator: React.FC<ParentNavigatorProps> = ({ onRoleSwitch }) => {
  return (
    <Stack.Navigator
      initialRouteName="ParentTabs"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="ParentTabs">
        {() => <ParentTabs onRoleSwitch={onRoleSwitch} />}
      </Stack.Screen>

      <Stack.Screen name="ParentLiveMap">
        {({ route, navigation }) => (
          <ParentLiveMapScreen
            studentId={route.params?.studentId}
            onBack={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="ParentAbsence">
        {({ route, navigation }) => (
          <ParentAbsenceScreen
            studentId={route.params?.studentId}
            onBack={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="ParentHandoverPin">
        {({ route, navigation }) => (
          <ParentHandoverPinScreen
            studentId={route.params?.studentId}
            onBack={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="ParentProfile">
        {({ navigation }) => (
          <ProfileSettingsScreen
            onBack={() => navigation.goBack()}
            onRoleSwitch={onRoleSwitch}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
