import { Tabs } from 'expo-router';
import {
  BarChart3,
  LayoutDashboard,
  PlusCircle,
  ShieldCheck,
  Users,
} from 'lucide-react-native';
import React from 'react';
import { GlassTabBar } from '@/components/GlassTabBar';
import { useRole } from '@/components/RoleProvider';
import { colors } from '@/constants/theme';

export default function TabLayout() {
  const { isAdmin } = useRole();

  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textFaint,
        sceneStyle: { backgroundColor: colors.bg },
        animation: 'shift',
        transitionSpec: {
          animation: 'timing',
          config: { duration: 260 },
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="new-entry"
        options={{
          title: 'New Entry',
          tabBarIcon: ({ color, size }) => <PlusCircle color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="customers"
        options={{
          title: 'Customers',
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ color, size }) => <BarChart3 color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="workspace"
        options={{
          title: 'Workspace',
          href: isAdmin ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <ShieldCheck color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
