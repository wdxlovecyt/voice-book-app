import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { ReaderText } from './ReaderText';
import { ReaderPageHeader } from './ReaderPageHeader';

import type { useScrollReader } from '../../hooks/useScrollReader';
import type { BookChapterContent } from '../../types/book';

type ScrollReaderProps = {
  chapter: BookChapterContent;
  chapters: BookChapterContent[];
  fontSize: number;
  lineSpacing: number;
  onPress: () => void;
  paragraphSpacing: number;
  reader: ReturnType<typeof useScrollReader>;
};

export function ScrollReader({
  chapter,
  chapters,
  fontSize,
  lineSpacing,
  onPress,
  paragraphSpacing,
  reader,
}: ScrollReaderProps) {
  return (
    <>
      <ReaderPageHeader title={(reader.visibleChapter ?? chapter).title} />
    <ScrollView
      contentContainerStyle={styles.content}
      key={`scroll-${reader.contentKey}`}
      maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
      onLayout={reader.onViewportLayout}
      onContentSizeChange={reader.onContentSizeChange}
      onMomentumScrollEnd={(event) => reader.handleScroll(event, true)}
      onScroll={reader.handleScroll}
      onScrollEndDrag={(event) => reader.handleScroll(event, true)}
      ref={reader.scrollViewRef}
      scrollEventThrottle={100}>
      {chapters.map((chapter) => (
        <Pressable
          key={chapter.chapter_id}
          onLayout={(event) =>
            reader.onChapterLayout(chapter.chapter_id, event)
          }
          onPress={onPress}
          style={styles.tapArea}>
          <Text variant="headlineSmall">{chapter.title}</Text>
          <View>
            {chapter.content
              .split(/\n+/)
              .filter(Boolean)
              .map((paragraph, index) => (
                <ReaderText
                  key={`${chapter.chapter_id}-${index}`}
                  fontSize={fontSize}
                  lineSpacing={lineSpacing}
                  paragraphSpacing={paragraphSpacing}>
                  {`　　${paragraph}`}
                </ReaderText>
              ))}
          </View>
        </Pressable>
      ))}
    </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    padding: 24,
  },
  tapArea: {
    flexGrow: 1,
    gap: 24,
  },
});
