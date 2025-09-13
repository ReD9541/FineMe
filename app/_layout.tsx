import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../src/context/AuthContext';

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        {/* NEW: settings is pushed on top of tabs */}
        <Stack.Screen name="settings" options={{ presentation: 'card', headerShown: false }} />
      </Stack>
    </AuthProvider>
  );
}
