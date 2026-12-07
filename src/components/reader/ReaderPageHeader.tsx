import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

export const READER_PAGE_HEADER_HEIGHT = 36;

export function ReaderPageHeader({ title }: { title: string }) {
  return (
    <View style={styles.header}>
      <Text numberOfLines={1} style={styles.title}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexShrink: 0,
    height: READER_PAGE_HEADER_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  title: {
    color: '#8a8a8a',
    fontSize: 12,
    lineHeight: 16,
  },
});
