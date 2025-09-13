import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import AuthGate from '../../src/components/AuthGate';
import { theme } from '../../src/theme';

function Gate({ children }: { children: React.ReactNode }) {
  return <AuthGate>{children}</AuthGate>;
}

export default function TabsLayout() {
  return (
    <Gate>
      <Tabs
        initialRouteName="home"  // <- Home opens first
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: theme.colors.card,
            borderTopColor: theme.colors.inputBorder,
            height: 80,
            paddingBottom: 20,
            paddingTop: 6,
          },
          tabBarActiveTintColor: theme.colors.text,
          tabBarInactiveTintColor: theme.colors.subtext,
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="diamond-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="accounts"
          options={{
            title: 'Accounts',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="wallet-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="add"
          options={{
            title: 'Add',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="add-circle-outline" size={size + 2} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="transactions"
          options={{
            title: 'Transactions',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="swap-horizontal-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            title: 'Reports',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="bar-chart-outline" size={size} color={color} />
            ),
          }}
        />
        {/* Settings tab removed — it’s now a pushed screen */}
      </Tabs>
    </Gate>
  );
}
