import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import BrandHeader from '../../src/components/BrandHeader';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme';

export default function SignIn() {
  const theme = useTheme();
  const router = useRouter();
  const { signIn, rememberMe, setRememberMe, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [emailErr, setEmailErr] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  function validate() {
    const e = email.trim();
    const p = password;
    let ok = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
      setEmailErr('Enter a valid email');
      ok = false;
    } else setEmailErr('');
    if (!p || p.length < 6) {
      setPwdErr('Password must be at least 6 characters');
      ok = false;
    } else setPwdErr('');
    return ok;
  }

  async function handleSignIn() {
    if (!validate()) return;
    try {
      setBusy(true);
      await signIn(email.trim().toLowerCase(), password);
      router.replace('/(tabs)/home');
    } catch (e: any) {
      Alert.alert('Sign in failed', e?.message ?? 'Please check your credentials');
    } finally {
      setBusy(false);
    }
  }

  async function handleForgot() {
    const e = email.trim();
    if (!e) return Alert.alert('Enter your email', 'Type your email so we can send a reset link.');
    try {
      await resetPassword(e);
      Alert.alert('Check inbox', 'We sent a password reset email.');
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Could not send reset email');
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        style={{ flex: 1, padding: theme.spacing(2), justifyContent: 'center' }}
      >
        <BrandHeader subtitle="FINANCE FOR ME" />

        <View style={{ gap: theme.spacing(1.5), marginTop: theme.spacing(1) }}>
          <View>
            <TextInput
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (emailErr) setEmailErr('');
              }}
              placeholder="Email"
              placeholderTextColor={theme.colors.subtext}
              keyboardAppearance={theme.dark ? 'dark' : 'light'}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
              textContentType="emailAddress"
              style={{
                backgroundColor: theme.colors.inputBg,
                borderColor: emailErr ? theme.colors.danger : theme.colors.inputBorder,
                borderWidth: 1,
                borderRadius: theme.radius.lg,
                paddingHorizontal: theme.spacing(2),
                paddingVertical: theme.spacing(1.75),
                color: theme.colors.text,
              }}
              returnKeyType="next"
            />
            {emailErr ? (
              <Text style={{ color: theme.colors.danger, marginTop: 6, fontSize: 12 }}>{emailErr}</Text>
            ) : null}
          </View>

          <View>
            <View
              style={{
                position: 'relative',
                justifyContent: 'center',
              }}
            >
              <TextInput
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (pwdErr) setPwdErr('');
                }}
                placeholder="Password"
                placeholderTextColor={theme.colors.subtext}
                keyboardAppearance={theme.dark ? 'dark' : 'light'}
                secureTextEntry={!showPwd}
                textContentType="password"
                onSubmitEditing={handleSignIn}
                style={{
                  backgroundColor: theme.colors.inputBg,
                  borderColor: pwdErr ? theme.colors.danger : theme.colors.inputBorder,
                  borderWidth: 1,
                  borderRadius: theme.radius.lg,
                  paddingHorizontal: theme.spacing(2),
                  paddingVertical: theme.spacing(1.75),
                  color: theme.colors.text,
                  paddingRight: 44,
                }}
              />
              <Pressable
                onPress={() => setShowPwd((v) => !v)}
                hitSlop={8}
                style={{
                  position: 'absolute',
                  right: 8,
                  top: 0,
                  bottom: 0,
                  width: 36,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name={showPwd ? 'eye-off' : 'eye'} size={18} color={theme.colors.subtext} />
              </Pressable>
            </View>
            {pwdErr ? (
              <Text style={{ color: theme.colors.danger, marginTop: 6, fontSize: 12 }}>{pwdErr}</Text>
            ) : null}
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: theme.spacing(1),
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={{ color: theme.colors.text, opacity: 0.9 }}>Remember me</Text>
            <Switch value={rememberMe} onValueChange={setRememberMe} />
          </View>
          <Pressable onPress={handleForgot} hitSlop={8}>
            <Text style={{ color: theme.colors.primary, fontWeight: '600' }}>Forgot password?</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={handleSignIn}
          disabled={busy}
          style={{
            marginTop: theme.spacing(2),
            backgroundColor: theme.colors.accent,
            borderRadius: theme.radius.xl,
            paddingVertical: theme.spacing(1.75),
            borderWidth: 1,
            borderColor: theme.colors.accent,
            opacity: busy ? 0.6 : 1,
          }}
        >
          <Text
            style={{
              color: theme.colors.onAccent,
              textAlign: 'center',
              fontWeight: '700',
              letterSpacing: 0.5,
            }}
          >
            {busy ? 'Signing in…' : 'Sign In'}
          </Text>
        </Pressable>

        <View style={{ marginTop: theme.spacing(2), alignItems: 'center' }}>
          <Link href="/(auth)/signup">
            <Text style={{ color: theme.colors.subtext }}>
              No account? <Text style={{ color: theme.colors.text, fontWeight: '600' }}>Create one →</Text>
            </Text>
          </Link>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
