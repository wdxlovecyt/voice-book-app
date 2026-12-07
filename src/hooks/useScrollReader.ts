import { useRef, useState } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
} from 'react-native';

import type { BookChapterContent } from '../types/book';

type ScrollReaderOptions = {
  bookId: string;
  chapter: BookChapterContent | null;
  chapters: BookChapterContent[];
  currentChapterId: number;
  followChapter: (chapterId: number) => void;
  initialOffset?: string;
  initialProgressUnit?: 'pixel' | 'ratio';
  onProgress: (chapterId: number, progress: number) => void;
  replaceChapter: (chapterId: number) => void;
  source: string;
};

export function useScrollReader({
  bookId: _bookId,
  chapter,
  chapters,
  currentChapterId,
  followChapter,
  initialOffset,
  initialProgressUnit,
  onProgress,
  replaceChapter,
  source: _source,
}: ScrollReaderOptions) {
  const [contentKey, setContentKey] = useState(0);
  const [visibleChapter, setVisibleChapter] =
    useState<BookChapterContent | null>(null);
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const chapterLayoutRef = useRef<
    Record<number, { height: number; y: number }>
  >({});
  const scrollViewportHeightRef = useRef(0);
  const scrollContentHeightRef = useRef(0);
  const initialPositionRef = useRef<{
    chapterId: number;
    offset: number;
    unit: 'pixel' | 'ratio';
  } | null>({
    chapterId: currentChapterId,
    offset: Math.max(0, Number(initialOffset) || 0),
    unit: initialProgressUnit ?? 'pixel',
  });
  const lastProgressUpdateRef = useRef(0);

  function getInitialScrollOffset() {
    const position = initialPositionRef.current;
    if (!position) return null;

    const layout = chapterLayoutRef.current[position.chapterId];
    const viewportHeight = scrollViewportHeightRef.current;
    const contentHeight = scrollContentHeightRef.current;
    if (!layout || viewportHeight <= 0 || contentHeight <= 0) {
      return null;
    }

    const chapterScrollableHeight = Math.max(
      0,
      layout.height - viewportHeight,
    );
    const chapterOffset =
      position.unit === 'ratio'
        ? Math.min(1, position.offset) * chapterScrollableHeight
        : Math.min(position.offset, chapterScrollableHeight);

    return Math.max(
      0,
      Math.min(
        layout.y + chapterOffset,
        contentHeight - viewportHeight,
      ),
    );
  }

  function restoreInitialProgress() {
    const y = getInitialScrollOffset();
    if (y === null) return;

    scrollViewRef.current?.scrollTo({ y, animated: false });
    if (y === 0) initialPositionRef.current = null;
  }

  function follow(nextChapterId: number) {
    followChapter(nextChapterId);
  }

  function jumpToChapter(nextChapterId: number) {
    initialPositionRef.current = null;
    chapterLayoutRef.current = {};
    setVisibleChapter(null);
    replaceChapter(nextChapterId);
    setContentKey((currentKey) => currentKey + 1);
    onProgress(nextChapterId, 0);
  }

  function saveReadingProgress(
    currentChapter: BookChapterContent,
    chapterOffset: number,
    chapterHeight: number,
  ) {
    const chapterScrollableHeight = Math.max(
      0,
      chapterHeight - scrollViewportHeightRef.current,
    );
    const clampedChapterOffset = Math.max(
      0,
      Math.min(chapterScrollableHeight, chapterOffset),
    );
    const progress =
      chapterScrollableHeight > 0
        ? clampedChapterOffset / chapterScrollableHeight
        : 0;

    onProgress(currentChapter.chapter_id, progress);
  }

  function handleScroll(
    event: NativeSyntheticEvent<NativeScrollEvent>,
    shouldSaveImmediately = false,
  ) {
    const { contentOffset, contentSize, layoutMeasurement } =
      event.nativeEvent;

    if (initialPositionRef.current) {
      const y = getInitialScrollOffset();
      if (y !== null && Math.abs(contentOffset.y - y) <= 1) {
        initialPositionRef.current = null;
      }
      return;
    }

    const scrolledChapter =
      chapters.reduce<BookChapterContent | null>(
        (lastVisibleChapter, item) => {
          const chapterLayout = chapterLayoutRef.current[item.chapter_id];

          return chapterLayout && chapterLayout.y <= contentOffset.y + 1
            ? item
            : lastVisibleChapter;
        },
        null,
      ) ?? chapter;
    const scrolledChapterLayout = scrolledChapter
      ? chapterLayoutRef.current[scrolledChapter.chapter_id]
      : null;

    if (scrolledChapter?.chapter_id !== visibleChapter?.chapter_id) {
      setVisibleChapter(scrolledChapter);
    }
    const previousChapter = chapters[0];

    if (
      chapter &&
      previousChapter &&
      previousChapter.chapter_id < chapter.chapter_id &&
      contentOffset.y <= 0
    ) {
      follow(previousChapter.chapter_id);
    }

    if (
      scrolledChapter &&
      scrolledChapterLayout &&
      (shouldSaveImmediately ||
        Date.now() - lastProgressUpdateRef.current >= 250)
    ) {
      lastProgressUpdateRef.current = Date.now();
      saveReadingProgress(
        scrolledChapter,
        contentOffset.y - scrolledChapterLayout.y,
        scrolledChapterLayout.height,
      );
    }

    if (
      chapter &&
      currentChapterId === chapter.chapter_id &&
      chapter.chapter_id < chapter.total_chapters &&
      contentOffset.y + layoutMeasurement.height >= contentSize.height - 1
    ) {
      follow(chapter.chapter_id + 1);
    }
  }

  function onChapterLayout(
    chapterId: number,
    event: LayoutChangeEvent,
  ) {
    chapterLayoutRef.current[chapterId] = {
      height: event.nativeEvent.layout.height,
      y: event.nativeEvent.layout.y,
    };
    restoreInitialProgress();
  }

  function onViewportLayout(event: LayoutChangeEvent) {
    scrollViewportHeightRef.current = event.nativeEvent.layout.height;
    restoreInitialProgress();
  }

  function onContentSizeChange(_width: number, height: number) {
    scrollContentHeightRef.current = height;
    restoreInitialProgress();
  }

  return {
    contentKey,
    handleScroll,
    jumpToChapter,
    onChapterLayout,
    onContentSizeChange,
    onViewportLayout,
    scrollViewRef,
    visibleChapter,
  };
}
