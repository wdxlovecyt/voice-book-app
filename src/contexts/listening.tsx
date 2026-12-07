import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  SINGLE_ROLE_SPEAKER,
  useListeningQueue,
} from '../hooks/useListeningQueue';
import {
  getApibiBookstoreIndex,
  getBookChapter,
  getBookDetail,
} from '../services/books';
import {
  loadBookListeningProgress,
  loadLatestListeningProgress,
  saveBookListeningProgress,
  saveBookNarrationSettings,
  saveBookRoleVoices,
  type ListeningProgress,
  type NarrationMode,
} from '../services/listeningProgress';
import {
  getListeningPlaybackRate,
  getListeningNarrationSettings,
  saveListeningNarrationSettings,
  saveListeningPlaybackRate,
} from '../services/listeningPreferences';
import { roleVoicesStore } from '../stores/roleVoices';
import type { BookChapterContent, BookDetail } from '../types/book';
import type { TtsVoice } from '../types/tts';

const DEFAULT_VOICE = 'zh-CN-XiaoxiaoNeural';

export type ListeningTarget = Omit<
  ListeningProgress,
  'updatedAt' | 'roleVoices' | 'narrationMode' | 'singleVoice'
>;

export type StartListeningOptions = {
  source: string;
  bookId: string;
  chapterId: number;
  startOffset?: number;
};

type ListeningQueue = ReturnType<typeof useListeningQueue>;

type ListeningContextValue = Omit<ListeningQueue, 'chapter'> & {
  book: BookDetail | null;
  chapter: BookChapterContent | null;
  listenTarget: ListeningTarget | null;
  narrationMode: NarrationMode;
  playbackRate: number;
  playingChapter: ListeningQueue['chapter'];
  roleVoices: Record<string, string>;
  singleVoice: string;
  voices: TtsVoice[];
  isFloatingPlayerVisible: boolean;
  startListening: (options: StartListeningOptions) => Promise<void>;
  resumeListening: () => Promise<void>;
  selectListeningChapter: (chapterId: number) => void;
  updatePlaybackRate: (rate: number) => void;
  updateRoleVoice: (speaker: string, voice: string) => void;
  updateNarrationMode: (mode: NarrationMode) => void;
  updateSingleVoice: (voice: string) => void;
  setFloatingPlayerVisible: (visible: boolean) => void;
  loadVoices: () => Promise<TtsVoice[]>;
};

const ListeningContext = createContext<ListeningContextValue | null>(null);

function getChapterKey(target: ListeningTarget) {
  return `${target.source}:${target.bookId}:${target.chapterId}`;
}

export function ListeningProvider({ children }: PropsWithChildren) {
  const [listenTarget, setListenTarget] = useState<ListeningTarget | null>(null);
  const [book, setBook] = useState<BookDetail | null>(null);
  const [roleVoices, setRoleVoices] = useState<Record<string, string>>({});
  const [narrationMode, setNarrationMode] = useState<NarrationMode>('single');
  const [singleVoice, setSingleVoice] = useState(DEFAULT_VOICE);
  const [voices, setVoices] = useState<TtsVoice[]>([]);
  const [isFloatingPlayerVisible, setFloatingPlayerVisible] =
    useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);

  useEffect(() => {
    void getListeningPlaybackRate().then(setPlaybackRate);
  }, []);

  const queuedChapterKeyRef = useRef<string | null>(null);
  const prefetchedChapterIdsRef = useRef(new Set<string>());
  const sessionRequestRef = useRef(0);
  const queue = useListeningQueue({ narrationMode, playbackRate, roleVoices });

  const startListening = useCallback(
    async ({
      source,
      bookId,
      chapterId,
      startOffset,
    }: StartListeningOptions) => {
      const requestId = ++sessionRequestRef.current;
      const [savedProgress, globalNarrationSettings, chapterContent] = await Promise.all([
        loadBookListeningProgress(source, bookId),
        getListeningNarrationSettings(),
        getBookChapter(source, bookId, String(chapterId)),
      ]);

      if (requestId !== sessionRequestRef.current) {
        return;
      }

      queue.initChapter(
        chapterContent,
        savedProgress?.narrationMode ?? globalNarrationSettings.narrationMode,
      );

      setBook(null);
      queuedChapterKeyRef.current = null;
      setRoleVoices({
        ...savedProgress?.roleVoices,
        [SINGLE_ROLE_SPEAKER]:
          savedProgress?.singleVoice ??
          globalNarrationSettings.singleVoice,
      });
      setNarrationMode(
        savedProgress?.narrationMode ?? globalNarrationSettings.narrationMode,
      );
      setSingleVoice(
        savedProgress?.singleVoice ?? globalNarrationSettings.singleVoice,
      );
      setListenTarget({
        source,
        bookId,
        chapterId: String(chapterId),
        progress: startOffset !== undefined
          ? Math.min(1, Math.max(0, startOffset))
          : savedProgress?.chapterId === String(chapterId)
            ? savedProgress.progress
            : 0,
      });
    },
    [queue.initChapter],
  );

  const resumeListening = useCallback(async () => {
    if (listenTarget) {
      return;
    }

    const progress = await loadLatestListeningProgress();
    if (!progress) {
      return;
    }

    await startListening({
      source: progress.source,
      bookId: progress.bookId,
      chapterId: Number(progress.chapterId),
    });
  }, [listenTarget, startListening]);

  const selectListeningChapter = useCallback(
    (chapterId: number) => {
      if (!listenTarget || chapterId === Number(listenTarget.chapterId)) {
        return;
      }

      queue.clear();
      queue.setCurrentChapterId(chapterId);
      queue.play();
      setListenTarget({
        ...listenTarget,
        chapterId: String(chapterId),
        progress: 0,
      });
    },
    [listenTarget, queue.clear, queue.setCurrentChapterId, queue.play],
  );

  const updatePlaybackRate = useCallback((rate: number) => {
    setPlaybackRate(rate);
    void saveListeningPlaybackRate(rate);
  }, []);

  const updateRoleVoice = useCallback(
    (speaker: string, voice: string) => {
      const nextRoleVoices = { ...roleVoices, [speaker]: voice };
      setRoleVoices(nextRoleVoices);

      if (listenTarget) {
        void saveBookRoleVoices(listenTarget, nextRoleVoices);
      }
    },
    [listenTarget, roleVoices],
  );

  const updateNarrationMode = useCallback(
    (mode: NarrationMode) => {
      const nextRoleVoices =
        mode === 'single'
          ? { ...roleVoices, [SINGLE_ROLE_SPEAKER]: singleVoice }
          : roleVoices;

      setNarrationMode(mode);
      queue.clearNarrationData(mode);
      setRoleVoices(nextRoleVoices);
      void saveListeningNarrationSettings({
        narrationMode: mode,
        singleVoice,
      });
      if (listenTarget) {
        void saveBookNarrationSettings(listenTarget, {
          narrationMode: mode,
          roleVoices: nextRoleVoices,
          singleVoice,
        });
      }
    },
    [listenTarget, roleVoices, singleVoice, queue.clearNarrationData],
  );

  const updateSingleVoice = useCallback(
    (voice: string) => {
      const nextRoleVoices = {
        ...roleVoices,
        [SINGLE_ROLE_SPEAKER]: voice,
      };

      setSingleVoice(voice);
      setRoleVoices(nextRoleVoices);
      void saveListeningNarrationSettings({
        narrationMode,
        singleVoice: voice,
      });
      if (listenTarget) {
        void saveBookNarrationSettings(listenTarget, {
          narrationMode,
          roleVoices: nextRoleVoices,
          singleVoice: voice,
        });
      }
    },
    [listenTarget, narrationMode, roleVoices],
  );

  const loadVoices = useCallback(async () => {
    const availableVoices = await roleVoicesStore.loadVoices();
    setVoices(availableVoices);
    return availableVoices;
  }, []);

  useEffect(() => {
    let isActive = true;

    async function loadTabBook() {
      const progress = await loadLatestListeningProgress();
      const latestBook = progress
        ? await getBookDetail(progress.source, progress.bookId)
        : await (async () => {
            const sections = await getApibiBookstoreIndex();
            const rankedBook = sections.find(
              (section) => section.id === 'toplist',
            )?.books[0];

            return rankedBook
              ? getBookDetail('apibi', rankedBook.id)
              : null;
          })();

      if (isActive && latestBook) {
        setBook((currentBook) => currentBook ?? latestBook);
      }
    }

    void loadTabBook().catch(() => {});

    return () => {
      isActive = false;
    };
  }, []);


  useEffect(() => {
    let isCurrentRequest = true;

    async function loadSessionChapter() {
      if (!listenTarget) {
        return;
      }

      const [bookDetail, chapterContent] = await Promise.all([
        getBookDetail(listenTarget.source, listenTarget.bookId),
        getBookChapter(
          listenTarget.source,
          listenTarget.bookId,
          listenTarget.chapterId,
        ),
      ]);

      if (isCurrentRequest) {
        setBook(bookDetail);
        const duration = queue.initChapter(chapterContent);
        queue.setCurrentTime(listenTarget.progress * duration);
        queue.play();
      }
    }

    void loadSessionChapter().catch(() => {});
    return () => {
      isCurrentRequest = false;
    };
  }, [listenTarget, narrationMode]);



  useEffect(() => {
    prefetchedChapterIdsRef.current.clear();
  }, [listenTarget?.bookId, listenTarget?.source]);

  useEffect(() => {
    const playingChapter = queue.chapter;
    if (
      !listenTarget ||
      !playingChapter ||
      playingChapter.chapter_id >= playingChapter.total_chapters ||
      queue.progress.duration - queue.progress.currentTime > 60
    ) {
      return;
    }

    const nextChapterId = playingChapter.chapter_id + 1;
    const prefetchKey = `${listenTarget.source}:${listenTarget.bookId}:${nextChapterId}`;
    if (prefetchedChapterIdsRef.current.has(prefetchKey)) {
      return;
    }

    prefetchedChapterIdsRef.current.add(prefetchKey);
    void getBookChapter(
      listenTarget.source,
      listenTarget.bookId,
      String(nextChapterId),
    )
      .then(queue.initChapter)
      .catch(() => {});
  }, [
    listenTarget,
    queue.chapter,
    queue.initChapter,
    queue.progress.currentTime,
    queue.progress.duration,
  ]);

  useEffect(() => {
    const playingChapter = queue.chapter;
    if (!listenTarget || !playingChapter) {
      return;
    }

    const saveProgress = () =>
      saveBookListeningProgress({
        source: listenTarget.source,
        bookId: listenTarget.bookId,
        chapterId: String(playingChapter.chapter_id),
        progress: queue.progress.value,
        roleVoices,
        narrationMode,
        singleVoice,
        updatedAt: Date.now(),
      });

    if (!queue.isPlaying) {
      void saveProgress();
      return;
    }

    const timer = setTimeout(() => {
      void saveProgress();
    }, 2000);

    return () => clearTimeout(timer);
  }, [
    listenTarget,
    narrationMode,
    queue.chapter,
    queue.isPlaying,
    queue.progress.currentTime,
    queue.progress.value,
    roleVoices,
    singleVoice,
  ]);

  useEffect(() => {
    let isCurrentRequest = true;

    async function ensureRoleVoices() {
      if (!queue.transcript.length) {
        return;
      }

      try {
        const availableVoices = await loadVoices();
        if (!isCurrentRequest) {
          return;
        }

        setVoices(availableVoices);
        const nextRoleVoices: Record<string, string> = {
          ...roleVoices,
          ...(narrationMode === 'single'
            ? { [SINGLE_ROLE_SPEAKER]: singleVoice }
            : {}),
        };

        for (const segment of queue.transcript) {
          if (nextRoleVoices[segment.speaker]) {
            continue;
          }

          nextRoleVoices[segment.speaker] =
            availableVoices.find(
              (voice) =>
                voice.gender.toLowerCase() ===
                (segment.gender === 'female' ? 'female' : 'male'),
            )?.name ??
            availableVoices[0]?.name ??
            DEFAULT_VOICE;
        }

        if (
          Object.keys(nextRoleVoices).some(
            (speaker) => nextRoleVoices[speaker] !== roleVoices[speaker],
          )
        ) {
          setRoleVoices(nextRoleVoices);
          if (listenTarget) {
            await saveBookRoleVoices(listenTarget, nextRoleVoices);
          }
        }
      } catch {}
    }

    void ensureRoleVoices();

    return () => {
      isCurrentRequest = false;
    };
  }, [
    listenTarget,
    narrationMode,
    queue.transcript,
    roleVoices,
    singleVoice,
    loadVoices,
  ]);

  const value = useMemo<ListeningContextValue>(
    () => ({
      ...queue,
      playingChapter: queue.chapter,
      book,
      chapter: queue.chapter,
      listenTarget,
      narrationMode,
      playbackRate,
      roleVoices,
      singleVoice,
      voices,
      isFloatingPlayerVisible,
      startListening,
      resumeListening,
      selectListeningChapter,
      updatePlaybackRate,
      updateRoleVoice,
      updateNarrationMode,
      updateSingleVoice,
      setFloatingPlayerVisible,
      loadVoices,
    }),
    [
      book,
      listenTarget,
      narrationMode,
      playbackRate,
      queue,
      isFloatingPlayerVisible,
      loadVoices,
      roleVoices,
      resumeListening,
      selectListeningChapter,
      singleVoice,
      startListening,
      updateNarrationMode,
      updatePlaybackRate,
      updateRoleVoice,
      updateSingleVoice,
      voices,
    ],
  );

  return (
    <ListeningContext.Provider value={value}>
      {children}
    </ListeningContext.Provider>
  );
}

export function useListeningPlayer() {
  const context = useContext(ListeningContext);

  if (!context) {
    throw new Error('useListeningPlayer 必须在 ListeningProvider 内使用。');
  }

  return context;
}
