import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import BrandHeader from '../../src/components/BrandHeader';
import { useAuth } from '../../src/context/AuthContext';
import { theme } from '../../src/theme';

export default function SignUp() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSignUp() {
    try {
      setBusy(true);
      await signUp(email, password);
      router.replace('/(tabs)/accounts');
    } catch (e: any) {
      Alert.alert('Create account failed', e?.message ?? 'Please try again');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        style={{ flex: 1, padding: theme.spacing(2), justifyContent: 'center' }}
      >
        <BrandHeader subtitle="CREATE YOUR ACCOUNT" />

        <View style={{ gap: theme.spacing(1.5) }}>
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
              paddingVertical: theme.spacing(1.75),
              color: theme.colors.text,
            }}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={theme.colors.subtext}
            keyboardAppearance="dark"
            secureTextEntry
            style={{
              backgroundColor: theme.colors.inputBg,
              borderColor: theme.colors.inputBorder,
              borderWidth: 1,
              borderRadius: theme.radius.lg,
              paddingHorizontal: theme.spacing(2),
              paddingVertical: theme.spacing(1.75),
              color: theme.colors.text,
            }}
          />
        </View>

        <Pressable
          onPress={handleSignUp}
          disabled={busy}
          style={{
            marginTop: theme.spacing(2),
            backgroundColor: theme.colors.card,
            borderRadius: theme.radius.xl,
            paddingVertical: theme.spacing(1.75),
            borderWidth: 1,
            borderColor: theme.colors.accent,
            opacity: busy ? 0.6 : 1,
          }}
        >
          <Text style={{ color: theme.colors.primary, textAlign: 'center', fontWeight: '700', letterSpacing: 0.5 }}>
            {busy ? 'Creating…' : 'Create Account'}
          </Text>
        </Pressable>

        <View style={{ marginTop: theme.spacing(2), alignItems: 'center' }}>
          <Link href="/(auth)/signin">
            <Text style={{ color: theme.colors.subtext }}>
              Have an account? <Text style={{ color: theme.colors.text, fontWeight: '600' }}>Sign in →</Text>
            </Text>
          </Link>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
