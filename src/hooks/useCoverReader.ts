import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { BookChapterContent } from '../types/book';
import { findReaderPageIndex } from '../stores/readerPages';
import {
  useMeasuredReaderPages,
  type ReaderPage,
} from './useMeasuredReaderPages';

export type CoverPage = ReaderPage;

type CoverMeasurement = {
  page: CoverPage;
  resolve: (pageId: string, measuredHeight: number) => void;
};

type CoverReaderOptions = {
  chapter: BookChapterContent | null;
  chapters: BookChapterContent[];
  currentChapterId: number;
  followChapter: (chapterId: number) => void;
  initialOffset?: string;
  initialProgressUnit?: 'pixel' | 'ratio';
  onProgress: (chapterId: number, progress: number) => void;
  pageStyleKey: string;
  replaceChapter: (chapterId: number) => void;
  windowWidth: number;
};


export function useCoverReader({
  chapter,
  chapters,
  currentChapterId,
  followChapter,
  initialOffset,
  initialProgressUnit,
  onProgress,
  pageStyleKey,
  replaceChapter,
  windowWidth,
}: CoverReaderOptions) {
  const [viewportHeight, setViewportHeight] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [readingPosition, setReadingPosition] = useState(() => ({
    chapterId: currentChapterId,
    offset:
      initialProgressUnit === 'ratio'
        ? Math.min(1, Math.max(0, Number(initialOffset) || 0))
        : 0,
  }));
  const previousChapter = useMemo(
    () =>
      chapters.find(
        (item) => item.chapter_id === currentChapterId - 1,
      ) ?? null,
    [chapters, currentChapterId],
  );
  const nextChapter = useMemo(
    () =>
      chapters.find(
        (item) => item.chapter_id === currentChapterId + 1,
      ) ?? null,
    [chapters, currentChapterId],
  );
  const previousPages = useMeasuredReaderPages(
    previousChapter,
    pageStyleKey,
    viewportHeight,
  );
  const currentPages = useMeasuredReaderPages(
    chapter,
    pageStyleKey,
    viewportHeight,
  );
  const nextPages = useMeasuredReaderPages(
    nextChapter,
    pageStyleKey,
    viewportHeight,
  );
  const pages = useMemo(
    () => [
      ...previousPages.pages,
      ...currentPages.pages,
      ...nextPages.pages,
    ],
    [
      currentPages.pages,
      nextPages.pages,
      previousPages.pages,
    ],
  );
  const measurements = useMemo<CoverMeasurement[]>(
    () =>
      [previousPages, currentPages, nextPages].flatMap(
        (pagination) =>
          pagination.measuredPage
            ? [
                {
                  page: pagination.measuredPage,
                  resolve: pagination.resolveMeasuredPage,
                },
              ]
            : [],
      ),
    [currentPages, nextPages, previousPages],
  );
  const initialPageIndex = useMemo(() => {
    if (!chapter) {
      return -1;
    }

    return findReaderPageIndex(
      pages,
      readingPosition.chapterId,
      readingPosition.offset,
    );
  }, [chapter, pages, readingPosition]);

  useEffect(() => {
    if (initialPageIndex >= 0 && windowWidth > 0) {
      scrollX.setValue(initialPageIndex * windowWidth);
    }
  }, [initialPageIndex, scrollX, windowWidth]);

  const handleScroll = Animated.event(
    [
      {
        nativeEvent: {
          contentOffset: {
            x: scrollX,
          },
        },
      },
    ],
    { useNativeDriver: true },
  );

  function getPageStyle(index: number) {
    return {
      transform: [
        {
          translateX: scrollX.interpolate({
            extrapolate: 'clamp',
            inputRange: [
              index * windowWidth,
              (index + 1) * windowWidth,
            ],
            outputRange: [0, windowWidth],
          }),
        },
      ],
      zIndex: index,
    };
  }

  function handlePageChange(
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) {
    if (!chapter || !pages.length || windowWidth <= 0) {
      return;
    }

    const pageIndex = Math.max(
      0,
      Math.min(
        pages.length - 1,
        Math.round(
          event.nativeEvent.contentOffset.x / windowWidth,
        ),
      ),
    );
    const page = pages[pageIndex];

    setReadingPosition({
      chapterId: page.chapter.chapter_id,
      offset: page.startOffset,
    });
    onProgress(page.chapter.chapter_id, page.startOffset);

    if (
      pageIndex === pages.length - 1 &&
      page.endOffset === 1 &&
      page.chapter.chapter_id < page.chapter.total_chapters
    ) {
      followChapter(page.chapter.chapter_id + 1);
    }
  }

  function jumpToChapter(nextChapterId: number) {
    setReadingPosition({ chapterId: nextChapterId, offset: 0 });
    replaceChapter(nextChapterId);
    onProgress(nextChapterId, 0);
  }

  return {
    getPageStyle,
    handlePageChange,
    handleScroll,
    hasInitialPage: initialPageIndex >= 0,
    initialPageIndex,
    jumpToChapter,
    measurements,
    onViewportLayout: setViewportHeight,
    pages,
  };
}
