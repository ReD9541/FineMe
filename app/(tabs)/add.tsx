import { Text, View } from 'react-native';
export default function AddScreen() {
  return (
    <View style={{ flex: 1, padding: 16 }}>
      <Text style={{ fontSize: 22, fontWeight: '700' }}>Quick Add</Text>
      <Text style={{ opacity: 0.6, marginTop: 4 }}>Add expense, income, transfer, or cash notes.</Text>
    </View>
  );
}
