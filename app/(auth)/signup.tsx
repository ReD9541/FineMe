import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import BrandHeader from '../../src/components/BrandHeader';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme';

export default function SignUp() {
  const theme = useTheme();
  const router = useRouter();
  const { signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [emailErr, setEmailErr] = useState('');
  const [pwdErr, setPwdErr] = useState('');
  const [confirmErr, setConfirmErr] = useState('');

  function validate() {
    let ok = true;
    const e = email.trim();
    const p = password;
    const c = confirm;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
      setEmailErr('Enter a valid email');
      ok = false;
    } else setEmailErr('');
    if (!p || p.length < 6) {
      setPwdErr('Password must be at least 6 characters');
      ok = false;
    } else setPwdErr('');
    if (c !== p) {
      setConfirmErr("Passwords don't match");
      ok = false;
    } else setConfirmErr('');
    return ok;
  }

  async function handleSignUp() {
    if (!validate()) return;
    try {
      setBusy(true);
      await signUp(email.trim().toLowerCase(), password);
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
            {emailErr ? <Text style={{ color: theme.colors.danger, marginTop: 6, fontSize: 12 }}>{emailErr}</Text> : null}
          </View>

          <View>
            <View style={{ position: 'relative', justifyContent: 'center' }}>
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
                textContentType="newPassword"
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
            {pwdErr ? <Text style={{ color: theme.colors.danger, marginTop: 6, fontSize: 12 }}>{pwdErr}</Text> : null}
          </View>

          <View>
            <View style={{ position: 'relative', justifyContent: 'center' }}>
              <TextInput
                value={confirm}
                onChangeText={(t) => {
                  setConfirm(t);
                  if (confirmErr) setConfirmErr('');
                }}
                placeholder="Confirm password"
                placeholderTextColor={theme.colors.subtext}
                keyboardAppearance={theme.dark ? 'dark' : 'light'}
                secureTextEntry={!showConfirm}
                textContentType="password"
                onSubmitEditing={handleSignUp}
                style={{
                  backgroundColor: theme.colors.inputBg,
                  borderColor: confirmErr ? theme.colors.danger : theme.colors.inputBorder,
                  borderWidth: 1,
                  borderRadius: theme.radius.lg,
                  paddingHorizontal: theme.spacing(2),
                  paddingVertical: theme.spacing(1.75),
                  color: theme.colors.text,
                  paddingRight: 44,
                }}
              />
              <Pressable
                onPress={() => setShowConfirm((v) => !v)}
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
                <Ionicons name={showConfirm ? 'eye-off' : 'eye'} size={18} color={theme.colors.subtext} />
              </Pressable>
            </View>
            {confirmErr ? <Text style={{ color: theme.colors.danger, marginTop: 6, fontSize: 12 }}>{confirmErr}</Text> : null}
          </View>
        </View>

        <Pressable
          onPress={handleSignUp}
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
          <Text style={{ color: theme.colors.onAccent, textAlign: 'center', fontWeight: '700', letterSpacing: 0.5 }}>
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
