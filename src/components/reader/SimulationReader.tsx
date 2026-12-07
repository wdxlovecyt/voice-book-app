import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { ReaderText } from './ReaderText';

import { NativeBookPageView } from './NativeBookPageView';
import { READER_PAGE_HEADER_HEIGHT } from './ReaderPageHeader';
import type { useSimulationReader } from '../../hooks/useSimulationReader';

type SimulationReaderProps = {
  backgroundColor: string;
  fontSize: number;
  lineSpacing: number;
  onPress: () => void;
  pageTextColor: string;
  paragraphSpacing: number;
  reader: ReturnType<typeof useSimulationReader>;
  windowWidth: number;
};

function MeasuredPage({
  fontSize,
  lineSpacing,
  page,
  paragraphSpacing,
}: {
  fontSize: number;
  lineSpacing: number;
  page: NonNullable<ReturnType<typeof useSimulationReader>['activePage']>;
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

export function SimulationReader({
  backgroundColor,
  fontSize,
  lineSpacing,
  onPress,
  pageTextColor,
  paragraphSpacing,
  reader,
  windowWidth,
}: SimulationReaderProps) {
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
          style={[styles.measurer, { width: windowWidth }] }>
          <View style={styles.page}>
            <MeasuredPage
              fontSize={fontSize}
              lineSpacing={lineSpacing}
              page={page}
              paragraphSpacing={paragraphSpacing}
            />
          </View>
        </View>
      ))}
      {!reader.activePage ? (
        <View style={styles.loading}>
          <ActivityIndicator />
        </View>
      ) : (
        <NativeBookPageView
          currentChapterTitle={reader.activePage.chapter.title}
          currentText={reader.currentText}
          fontSize={fontSize}
          lineSpacing={lineSpacing}
          nextChapterTitle={reader.nextPage?.chapter.title ?? ''}
          nextPageTitle={
            reader.nextPage?.isFirstPage
              ? reader.nextPage.chapter.title
              : ''
          }
          nextText={reader.nextPage?.content ?? ''}
          onPageTap={onPress}
          onPageTurn={(event) =>
            reader.onPageTurn(event.nativeEvent.direction)
          }
          pageBackgroundColor={backgroundColor}
          pageTextColor={pageTextColor}
          pageTitle={
            reader.activePage.isFirstPage
              ? reader.activePage.chapter.title
              : ''
          }
          paragraphSpacing={paragraphSpacing}
          previousChapterTitle={reader.previousPage?.chapter.title ?? ''}
          previousPageTitle={
            reader.previousPage?.isFirstPage
              ? reader.previousPage.chapter.title
              : ''
          }
          previousText={reader.previousPage?.content ?? ''}
          style={StyleSheet.absoluteFill}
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
