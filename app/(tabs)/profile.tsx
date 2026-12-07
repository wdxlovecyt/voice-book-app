import { StyleSheet, View } from 'react-native';
import { Appbar } from 'react-native-paper';

export default function ProfileScreen() {
  return (
    <View style={styles.screen}>
      <Appbar.Header>
        <Appbar.Content title="我的" />
      </Appbar.Header>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
