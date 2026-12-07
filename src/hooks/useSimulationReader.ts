import { useMemo, useState } from 'react';

import type { BookChapterContent } from '../types/book';
import { findReaderPageIndex } from '../stores/readerPages';
import {
  useMeasuredReaderPages,
  type ReaderPage,
} from './useMeasuredReaderPages';

type SimulationMeasurement = {
  page: ReaderPage;
  resolve: (pageId: string, measuredHeight: number) => void;
};

type SimulationReaderOptions = {
  chapter: BookChapterContent | null;
  chapters: BookChapterContent[];
  currentChapterId: number;
  followChapter: (chapterId: number) => void;
  initialOffset?: string;
  initialProgressUnit?: 'pixel' | 'ratio';
  onProgress: (chapterId: number, progress: number) => void;
  pageStyleKey: string;
  replaceChapter: (chapterId: number) => void;
};

export function useSimulationReader({
  chapter,
  chapters,
  currentChapterId,
  followChapter,
  initialOffset,
  initialProgressUnit,
  onProgress,
  pageStyleKey,
  replaceChapter,
}: SimulationReaderOptions) {
  const [viewportHeight, setViewportHeight] = useState(0);
  const [readingPosition, setReadingPosition] = useState<{
    chapterId: number;
    offset: number;
  } | null>(null);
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
    [currentPages.pages, nextPages.pages, previousPages.pages],
  );
  const measurements = useMemo<SimulationMeasurement[]>(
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
  const initialProgress =
    initialProgressUnit === 'ratio'
      ? Math.min(1, Math.max(0, Number(initialOffset) || 0))
      : initialProgressUnit === 'pixel' && chapter?.content.length
        ? Math.min(
            1,
            Math.max(
              0,
              (Number(initialOffset) || 0) / chapter.content.length,
            ),
          )
        : 0;
  const activePageIndex = findReaderPageIndex(
    pages,
    readingPosition?.chapterId ?? chapter?.chapter_id ?? currentChapterId,
    readingPosition?.offset ?? initialProgress,
  );
  const activePage = pages[activePageIndex] ?? null;

  function handlePageTurn(direction: 'next' | 'previous') {
    const nextPageIndex =
      activePageIndex + (direction === 'next' ? 1 : -1);
    const nextPage = pages[nextPageIndex];

    if (!nextPage) return;

    setReadingPosition({
      chapterId: nextPage.chapter.chapter_id,
      offset: nextPage.startOffset,
    });
    onProgress(nextPage.chapter.chapter_id, nextPage.startOffset);

    if (
      nextPageIndex === pages.length - 1 &&
      nextPage.endOffset === 1 &&
      nextPage.chapter.chapter_id < nextPage.chapter.total_chapters
    ) {
      followChapter(nextPage.chapter.chapter_id + 1);
    }
  }

  function jumpToChapter(nextChapterId: number) {
    setReadingPosition({ chapterId: nextChapterId, offset: 0 });
    replaceChapter(nextChapterId);
    onProgress(nextChapterId, 0);
  }

  return {
    activePage,
    currentText: activePage?.content ?? '',
    measurements,
    nextPage: activePageIndex >= 0 ? pages[activePageIndex + 1] ?? null : null,
    onPageTurn: handlePageTurn,
    onViewportLayout: setViewportHeight,
    previousPage:
      activePageIndex > 0 ? pages[activePageIndex - 1] ?? null : null,
    jumpToChapter,
  };
}
