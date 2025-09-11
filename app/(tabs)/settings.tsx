import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useAuth } from '../../src/context/AuthContext';
import { theme } from '../../src/theme';

export default function SettingsScreen() {
  const { user, resetPassword, signOut } = useAuth();
  const [email, setEmail] = useState(user?.email ?? '');
  const [busyReset, setBusyReset] = useState(false);
  const [busySignOut, setBusySignOut] = useState(false);

  useEffect(() => {
    setEmail(user?.email ?? '');
  }, [user?.email]);

  async function handleReset() {
    if (!email) {
      Alert.alert('Enter email', 'Please enter the email to reset.');
      return;
    }
    try {
      setBusyReset(true);
      await resetPassword(email);
      Alert.alert(
        'Check your inbox',
        `If an account exists for ${email}, you’ll receive a password reset email shortly.`
      );
    } catch (e: any) {
      Alert.alert('Could not send reset email', e?.message ?? 'Please try again');
    } finally {
      setBusyReset(false);
    }
  }

  async function handleSignOut() {
    try {
      setBusySignOut(true);
      await signOut();
    } finally {
      setBusySignOut(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg, padding: theme.spacing(2) }}>
      <Text style={{ fontSize: 22, fontWeight: '800', color: theme.colors.text, marginBottom: theme.spacing(2) }}>
        Settings
      </Text>

      {/* Account section */}
      <View
        style={{
          backgroundColor: theme.colors.card,
          borderRadius: theme.radius.xl,
          borderWidth: 1,
          borderColor: theme.colors.inputBorder,
          padding: theme.spacing(2),
          marginBottom: theme.spacing(2),
        }}
      >
        <Text style={{ color: theme.colors.subtext, marginBottom: theme.spacing(1) }}>Signed in as</Text>
        <TextInput
          value={email} 
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor={theme.colors.subtext}
          keyboardAppearance="dark"
          autoCapitalize="none"
          keyboardType="email-address"
          style={{
            backgroundColor: theme.colors.inputBg,
            borderColor: theme.colors.inputBorder,
            borderWidth: 1,
            borderRadius: theme.radius.lg,
            paddingHorizontal: theme.spacing(2),
            paddingVertical: theme.spacing(1.5),
            color: theme.colors.text,
          }}
        />

        <Pressable
          onPress={handleReset}
          disabled={busyReset}
          style={{
            marginTop: theme.spacing(2),
            backgroundColor: theme.colors.card,
            borderRadius: theme.radius.xl,
            paddingVertical: theme.spacing(1.5),
            borderWidth: 1,
            borderColor: theme.colors.accent,
            opacity: busyReset ? 0.6 : 1,
          }}
        >
          <Text style={{ color: theme.colors.primary, textAlign: 'center', fontWeight: '700' }}>
            {busyReset ? 'Sending…' : 'Send password reset email'}
          </Text>
        </Pressable>
      </View>

      {/* Danger/utility section */}
      <View
        style={{
          backgroundColor: theme.colors.card,
          borderRadius: theme.radius.xl,
          borderWidth: 1,
          borderColor: theme.colors.inputBorder,
          padding: theme.spacing(2),
        }}
      >
        <Pressable
          onPress={handleSignOut}
          disabled={busySignOut}
          style={{
            backgroundColor: '#2A2A2A',
            borderRadius: theme.radius.xl,
            paddingVertical: theme.spacing(1.5),
            borderWidth: 1,
            borderColor: theme.colors.inputBorder,
            opacity: busySignOut ? 0.6 : 1,
          }}
        >
          <Text style={{ color: theme.colors.text, textAlign: 'center', fontWeight: '700' }}>
            {busySignOut ? 'Signing out…' : 'Sign out'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
