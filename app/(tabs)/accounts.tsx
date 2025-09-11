import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../../src/context/AuthContext';

export default function AccountsScreen() {
  const { signOut } = useAuth();
  return (
    <View style={{ flex: 1, padding: 16 }}>
      <Text style={{ fontSize: 22, fontWeight: '700' }}>Your Accounts</Text>
      <View style={{ height: 16 }} />
      <Pressable onPress={signOut} style={{ backgroundColor: '#eee', padding: 12, borderRadius: 10 }}>
        <Text>Sign Out</Text>
      </Pressable>
    </View>
  );
}
