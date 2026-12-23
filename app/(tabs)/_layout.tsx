import React from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { THEME } from '@/constants/theme';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 20 : 10);
  const tabBarHeight = 58 + bottomInset;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: Platform.OS === 'android',
        tabBarActiveTintColor: THEME.red,
        tabBarInactiveTintColor: THEME.muted,
        tabBarItemStyle: {
          paddingHorizontal: 2,
        },
        tabBarLabel: ({ color, children }) => (
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[styles.tabLabel, { color }]}
          >
            {children}
          </Text>
        ),
        tabBarStyle: {
          backgroundColor: THEME.surface,
          borderTopColor: THEME.border,
          borderTopWidth: 1,
          height: tabBarHeight,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Events',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'flame' : 'flame-outline'}
              size={22}
              color={focused ? THEME.red : THEME.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="organizers"
        options={{
          title: 'Organizers',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'people' : 'people-outline'}
              size={22}
              color={focused ? THEME.red : THEME.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="venues"
        options={{
          title: 'Venues',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'location' : 'location-outline'}
              size={22}
              color={focused ? THEME.red : THEME.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="sounds"
        options={{
          title: 'Sound Systems',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'volume-high' : 'volume-high-outline'}
              size={22}
              color={focused ? THEME.red : THEME.muted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="promote"
        options={{
          title: 'Promote',
          href: null,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
  },
});
