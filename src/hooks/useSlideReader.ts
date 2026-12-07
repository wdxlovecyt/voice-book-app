import { useMemo, useState } from 'react';
import type {
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';

import type { BookChapterContent } from '../types/book';
import { findReaderPageIndex } from '../stores/readerPages';
import {
  useMeasuredReaderPages,
  type ReaderPage,
} from './useMeasuredReaderPages';

export type { ReaderPage } from './useMeasuredReaderPages';

type SlideMeasurement = {
  page: ReaderPage;
  resolve: (pageId: string, measuredHeight: number) => void;
};

type SlideReaderOptions = {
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


export function useSlideReader({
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
}: SlideReaderOptions) {
  const [slideViewportHeight, setSlideViewportHeight] = useState(0);
  const [readingPosition, setReadingPosition] = useState(() => ({
    chapterId: currentChapterId,
    offset:
      initialProgressUnit === 'ratio'
        ? Math.min(1, Math.max(0, Number(initialOffset) || 0))
        : 0,
  }));
  const previousChapter = useMemo(
    () =>
      chapters.find((item) => item.chapter_id === currentChapterId - 1) ??
      null,
    [chapters, currentChapterId],
  );
  const nextChapter = useMemo(
    () =>
      chapters.find((item) => item.chapter_id === currentChapterId + 1) ??
      null,
    [chapters, currentChapterId],
  );
  const previousPages = useMeasuredReaderPages(
    previousChapter,
    pageStyleKey,
    slideViewportHeight,
  );
  const currentPages = useMeasuredReaderPages(
    chapter,
    pageStyleKey,
    slideViewportHeight,
  );
  const nextPages = useMeasuredReaderPages(
    nextChapter,
    pageStyleKey,
    slideViewportHeight,
  );
  const slidePages = useMemo(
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
  const measurements = useMemo<SlideMeasurement[]>(
    () =>
      [previousPages, currentPages, nextPages].flatMap((pagination) =>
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

  const initialSlidePageIndex = useMemo(() => {
    if (!chapter) {
      return -1;
    }

    return findReaderPageIndex(
      slidePages,
      readingPosition.chapterId,
      readingPosition.offset,
    );
  }, [chapter, readingPosition, slidePages]);

  function handleSlidePageChange(
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) {
    if (!chapter || !slidePages.length || windowWidth <= 0) {
      return;
    }

    const pageIndex = Math.max(
      0,
      Math.min(
        slidePages.length - 1,
        Math.round(event.nativeEvent.contentOffset.x / windowWidth),
      ),
    );
    const page = slidePages[pageIndex];

    setReadingPosition({
      chapterId: page.chapter.chapter_id,
      offset: page.startOffset,
    });
    onProgress(page.chapter.chapter_id, page.startOffset);

    if (
      pageIndex === slidePages.length - 1 &&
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
    handleSlidePageChange,
    hasInitialSlidePage: initialSlidePageIndex >= 0,
    initialSlidePageIndex,
    jumpToChapter,
    measurements,
    onViewportLayout: setSlideViewportHeight,
    slidePages,
  };
}
