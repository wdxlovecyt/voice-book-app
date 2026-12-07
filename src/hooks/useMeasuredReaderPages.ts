import { useMemo, useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';
import type { BookChapterContent } from '../types/book';
import { getReaderPagesStore } from '../stores/readerPages';

export type { ReaderPage } from '../stores/readerPages';

export function useMeasuredReaderPages(
  chapter: BookChapterContent | null,
  pageStyleKey: string,
  pageHeight: number,
) {
  const { width, fontScale } = useWindowDimensions();
  const layoutKey = JSON.stringify([
    pageStyleKey,
    width,
    pageHeight,
    fontScale,
  ]);
  const store = useMemo(
    () => getReaderPagesStore(chapter, layoutKey, pageHeight),
    [chapter, layoutKey, pageHeight],
  );
  const { pages, measuredPage } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );

  function resolveMeasuredPage(pageId: string, measuredHeight: number) {
    store.resolveMeasuredPage(measuredPage, pageId, measuredHeight);
  }

  return { measuredPage, pages, resolveMeasuredPage };
}
