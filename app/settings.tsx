import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '../src/context/AuthContext';
import CsvCard from '../src/features/csv/CsvCard';
import { updateUserProfile, useUserProfile } from '../src/features/user/profile';
import LookPicker from '../src/components/LookPicker';
import Page from '../src/components/Page';
import { useTheme } from '../src/theme';


export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user, resetPassword, signOut } = useAuth();
  const uid = user?.uid;
  const { profile, loading } = useUserProfile(uid);

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setEmail(profile.email ?? '');
      setName(profile.name ?? '');
      setCurrency(profile.currency ?? '');
    }
  }, [profile]);

  async function handleSave() {
    if (!uid) return;
    try {
      setSaving(true);
      await updateUserProfile(uid, {
        email: email.trim(),
        name: name.trim(),
        currency: currency.trim(),
      });
      Alert.alert('Saved', 'Profile updated successfully');
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not update profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    try {
      await resetPassword(email);
      Alert.alert('Check inbox', 'Password reset email sent');
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not send reset email');
    }
  }

  return (
    <Page>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: theme.spacing(2), paddingBottom: theme.spacing(1), paddingTop: 2 }}>
            <Pressable
              onPress={() => router.back()}
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.colors.cardHigh,
                borderWidth: 1,
                borderColor: theme.colors.track,
              }}
              hitSlop={8}
            >
              <Ionicons name="chevron-back" size={18} color={theme.colors.text} />
            </Pressable>
            <Text style={{ fontSize: 22, fontFamily: theme.font.bold, color: theme.colors.text }}>Settings</Text>
          </View>

          <ScrollView
            contentContainerStyle={{ paddingHorizontal: theme.spacing(2), paddingBottom: theme.spacing(4), gap: theme.spacing(1.25) }}
            keyboardShouldPersistTaps="handled"
          >
            <LookPicker />
            {loading ? (
              <Text style={{ color: theme.colors.subtext }}>Loading profile…</Text>
            ) : (
              <>
                <View style={{ backgroundColor: theme.colors.card, borderRadius: theme.radius.xl, borderWidth: 1, borderColor: theme.colors.track, padding: theme.spacing(2) }}>
                  <Text style={{ color: theme.colors.subtext, marginBottom: 6 }}>Name</Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Full name"
                    placeholderTextColor={theme.colors.subtext}
                    style={{
                      backgroundColor: theme.colors.inputBg,
                      borderColor: theme.colors.track,
                      borderWidth: 1,
                      borderRadius: theme.radius.lg,
                      padding: theme.spacing(2),
                      marginBottom: theme.spacing(2),
                      color: theme.colors.text,
                    }}
                  />

                  <Text style={{ color: theme.colors.subtext, marginBottom: 6 }}>Email</Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="Email"
                    placeholderTextColor={theme.colors.subtext}
                    style={{
                      backgroundColor: theme.colors.inputBg,
                      borderColor: theme.colors.track,
                      borderWidth: 1,
                      borderRadius: theme.radius.lg,
                      padding: theme.spacing(2),
                      marginBottom: theme.spacing(2),
                      color: theme.colors.text,
                    }}
                  />

                  <Text style={{ color: theme.colors.subtext, marginBottom: 6 }}>Currency</Text>
                  <TextInput
                    value={currency}
                    onChangeText={setCurrency}
                    autoCapitalize="characters"
                    maxLength={3}
                    placeholder="AUD"
                    placeholderTextColor={theme.colors.subtext}
                    style={{
                      backgroundColor: theme.colors.inputBg,
                      borderColor: theme.colors.track,
                      borderWidth: 1,
                      borderRadius: theme.radius.lg,
                      padding: theme.spacing(2),
                      marginBottom: theme.spacing(2),
                      color: theme.colors.text,
                      width: 110,
                    }}
                  />

                  <Pressable
                    onPress={handleSave}
                    disabled={saving}
                    style={{
                      backgroundColor: theme.colors.accent,
                      borderRadius: theme.radius.xl,
                      paddingVertical: theme.spacing(1.5),
                      borderWidth: 1,
                      borderColor: theme.colors.accent,
                      opacity: saving ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ color: theme.colors.onAccent, textAlign: 'center', fontWeight: '700' }}>
                      {saving ? 'Saving…' : 'Save changes'}
                    </Text>
                  </Pressable>
                </View>

                {uid && <CsvCard uid={uid} />}

                <View style={{ backgroundColor: theme.colors.card, borderRadius: theme.radius.xl, borderWidth: 1, borderColor: theme.colors.track, padding: theme.spacing(2) }}>
                  <Text style={{ color: theme.colors.text, fontWeight: '700', marginBottom: theme.spacing(1) }}>Security</Text>

                  <Pressable
                    onPress={handleReset}
                    style={{
                      backgroundColor: theme.colors.accent,
                      borderRadius: theme.radius.xl,
                      paddingVertical: theme.spacing(1.5),
                      borderWidth: 1,
                      borderColor: theme.colors.accent,
                      marginBottom: theme.spacing(1),
                    }}
                  >
                    <Text style={{ color: theme.colors.onAccent, textAlign: 'center', fontWeight: '700' }}>
                      Send password reset email
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={signOut}
                    style={{
                      backgroundColor: theme.colors.inputBg,
                      borderRadius: theme.radius.xl,
                      paddingVertical: theme.spacing(1.5),
                      borderWidth: 1,
                      borderColor: theme.colors.track,
                    }}
                  >
                    <Text style={{ color: theme.colors.text, textAlign: 'center', fontWeight: '700' }}>
                      Sign out
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </ScrollView>
    </Page>
  );
}
