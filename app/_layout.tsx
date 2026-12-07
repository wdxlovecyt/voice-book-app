import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';

import { BookshelfProvider } from '../src/contexts/bookshelf';
import { PersistentListeningPlayer } from '../src/components/PersistentListeningPlayer';
import { ListeningProvider } from '../src/contexts/listening';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PaperProvider>
        <BookshelfProvider>
          <ListeningProvider>
            <Stack screenOptions={{ headerShown: false }} />
            <PersistentListeningPlayer />
          </ListeningProvider>
        </BookshelfProvider>
      </PaperProvider>
    </GestureHandlerRootView>
  );
}
