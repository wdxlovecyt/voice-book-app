import type { BookChapterContent } from '../types/book';

export type ReaderPage = {
  chapter: BookChapterContent;
  content: string;
  endOffset: number;
  id: string;
  isFirstPage: boolean;
  startOffset: number;
};

export function findReaderPageIndex(
  pages: ReaderPage[],
  chapterId: number,
  offset: number,
) {
  return pages.findIndex(
    (page) =>
      page.chapter.chapter_id === chapterId &&
      page.startOffset <= offset &&
      (offset < page.endOffset ||
        (offset === 1 && page.endOffset === 1)),
  );
}

type PaginationCursor = {
  end: number;
  start: number;
};

type PaginationSnapshot = {
  pages: ReaderPage[];
  measuredPage: ReaderPage | null;
};

type ReaderPagesStore = {
  getSnapshot: () => PaginationSnapshot;
  subscribe: (listener: () => void) => () => void;
  resolveMeasuredPage: (
    expectedPage: ReaderPage | null,
    pageId: string,
    measuredHeight: number,
  ) => void;
};

const INITIAL_PAGE_CHARACTERS = 240;
const chapterStores = new WeakMap<
  BookChapterContent,
  Map<string, ReaderPagesStore>
>();
const emptySnapshot: PaginationSnapshot = {
  pages: [],
  measuredPage: null,
};
const emptyStore: ReaderPagesStore = {
  getSnapshot: () => emptySnapshot,
  subscribe: () => () => {},
  resolveMeasuredPage: () => {},
};

function createStore(
  chapter: BookChapterContent,
  pageHeight: number,
): ReaderPagesStore {
  const content = chapter.content.trim();
  const listeners = new Set<() => void>();
  let cursor: PaginationCursor | null = {
    start: 0,
    end: Math.min(content.length, INITIAL_PAGE_CHARACTERS),
  };

  function createPage(start: number, end: number): ReaderPage {
    return {
      chapter,
      content: content.slice(start, end).trim(),
      endOffset: content.length ? end / content.length : 1,
      id: `${chapter.chapter_id}-${start}`,
      isFirstPage: start === 0,
      startOffset: content.length ? start / content.length : 0,
    };
  }

  let snapshot: PaginationSnapshot = {
    pages: [],
    measuredPage: createPage(cursor.start, cursor.end),
  };

  function publish(pages: ReaderPage[]) {
    snapshot = {
      pages,
      measuredPage: cursor
        ? createPage(cursor.start, cursor.end)
        : null,
    };
    listeners.forEach((listener) => listener());
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    resolveMeasuredPage(expectedPage, pageId, measuredHeight) {
      const measuredPage = snapshot.measuredPage;
      if (
        !cursor ||
        !measuredPage ||
        measuredPage !== expectedPage ||
        measuredPage.id !== pageId
      ) {
        return;
      }

      const candidateLength = cursor.end - cursor.start;
      if (measuredHeight > pageHeight && candidateLength > 1) {
        const fittedLength = Math.max(
          1,
          Math.floor((candidateLength * pageHeight) / measuredHeight),
        );

        if (fittedLength < candidateLength) {
          cursor = { ...cursor, end: cursor.start + fittedLength };
          publish(snapshot.pages);
          return;
        }
      }

      const pages = [...snapshot.pages, measuredPage];
      cursor =
        cursor.end >= content.length
          ? null
          : {
              start: cursor.end,
              end: Math.min(
                content.length,
                cursor.end + INITIAL_PAGE_CHARACTERS,
              ),
            };
      publish(pages);
    },
  };
}

export function getReaderPagesStore(
  chapter: BookChapterContent | null,
  layoutKey: string,
  pageHeight: number,
): ReaderPagesStore {
  if (!chapter || pageHeight <= 0) return emptyStore;

  let stores = chapterStores.get(chapter);
  if (!stores) {
    stores = new Map();
    chapterStores.set(chapter, stores);
  }

  let store = stores.get(layoutKey);
  if (!store) {
    store = createStore(chapter, pageHeight);
    stores.set(layoutKey, store);
  }
  return store;
}
