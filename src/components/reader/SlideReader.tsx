import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { ReaderText } from './ReaderText';
import {
  ReaderPageHeader,
  READER_PAGE_HEADER_HEIGHT,
} from './ReaderPageHeader';

import type {
  ReaderPage,
  useSlideReader,
} from '../../hooks/useSlideReader';

type SlideReaderProps = {
  fontSize: number;
  lineSpacing: number;
  onPress: () => void;
  paragraphSpacing: number;
  reader: ReturnType<typeof useSlideReader>;
  renderKey: string;
  windowWidth: number;
};

function PageContent({
  fontSize,
  lineSpacing,
  page,
  paragraphSpacing,
}: {
  fontSize: number;
  lineSpacing: number;
  page: ReaderPage;
  paragraphSpacing: number;
}) {
  return (
    <>
      {page.isFirstPage ? (
        <Text variant="headlineSmall">{page.chapter.title}</Text>
      ) : null}
      <View>
        {page.content
          .split(/\n+/)
          .filter(Boolean)
          .map((paragraph, index) => (
            <ReaderText
              key={`${page.id}-${index}`}
              fontSize={fontSize}
              lineSpacing={lineSpacing}
              paragraphSpacing={paragraphSpacing}>
              {`　　${paragraph}`}
            </ReaderText>
          ))}
      </View>
    </>
  );
}

export function SlideReader({
  fontSize,
  lineSpacing,
  onPress,
  paragraphSpacing,
  reader,
  renderKey,
  windowWidth,
}: SlideReaderProps) {
  return (
    <View
      onLayout={({ nativeEvent }) =>
        reader.onViewportLayout(
          Math.max(0, nativeEvent.layout.height - READER_PAGE_HEADER_HEIGHT),
        )
      }
      style={styles.viewport}>
      {reader.measurements.map(({ page, resolve }) => (
        <View
          key={`${page.id}-${page.content.length}`}
          onLayout={({ nativeEvent }) =>
            resolve(page.id, nativeEvent.layout.height)
          }
          pointerEvents="none"
          style={[styles.measurer, { width: windowWidth }]}>
          <View style={styles.page}>
            <PageContent
              fontSize={fontSize}
              lineSpacing={lineSpacing}
              page={page}
              paragraphSpacing={paragraphSpacing}
            />
          </View>
        </View>
      ))}
      {!reader.hasInitialSlidePage ? (
        <View style={styles.loading}>
          <ActivityIndicator />
        </View>
      ) : (
        <FlatList
          data={reader.slidePages}
          getItemLayout={(_, index) => ({
            index,
            length: windowWidth,
            offset: windowWidth * index,
          })}
          horizontal
          initialNumToRender={3}
          initialScrollIndex={reader.initialSlidePageIndex}
          key={renderKey}
          keyExtractor={(item) => item.id}
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          onMomentumScrollEnd={reader.handleSlidePageChange}
          pagingEnabled
          renderItem={({ item }) => (
            <Pressable
              onPress={onPress}
              style={{ width: windowWidth }}>
              <ReaderPageHeader title={item.chapter.title} />
              <View style={styles.page}>
                <PageContent
                  fontSize={fontSize}
                  lineSpacing={lineSpacing}
                  page={item}
                  paragraphSpacing={paragraphSpacing}
                />
              </View>
            </Pressable>
          )}
          showsHorizontalScrollIndicator={false}
          windowSize={3}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  measurer: {
    left: 0,
    opacity: 0,
    position: 'absolute',
    top: 0,
  },
  page: {
    gap: 24,
    padding: 24,
  },
  viewport: {
    flex: 1,
  },
});
