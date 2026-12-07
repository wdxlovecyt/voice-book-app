import { useCallback, useEffect, useRef, useState } from 'react';
import { useAudioPlaylist, useAudioPlaylistStatus } from 'expo-audio';
import {
  clearMissingAudio,
  deleteAudio,
  releaseAudioFile,
  trimAudioCache,
} from '../services/audioCache';

import {
  analyzeChapterRoles,
  getAudio,
  getTextDuration,
  type ChapterRoleSegment,
} from '../services/chapterSpeech';
import type { NarrationMode } from '../services/listeningProgress';
import { type TtsAudio } from '../services/tts';
import type { BookChapterContent } from '../types/book';
import { roleVoicesStore } from '../stores/roleVoices';

export const SINGLE_ROLE_SPEAKER = '旁白';

export type AudioRoleSegment = ChapterRoleSegment & {
  audio?: TtsAudio | null;
  audioTask?: Promise<void>;
};

export type MultiRoleBatch = {
  subSegment: AudioRoleSegment[];
  audioTask?: Promise<void>;
  duration: number;
};

export type ChapterData = {
  chapter: BookChapterContent;
  duration: number;
  analysisStatus: 'loading' | 'complete' | 'failed';
  roleSegments: AudioRoleSegment[] | MultiRoleBatch[];
};

function splitSingleChapter(
  content: string,
): Array<{ content: string; duration: number }> {
  return (content.match(/[^。！？!?\r\n]+[。！？!?]*[”’」』）)]*|[。！？!?]+/g) ?? [])
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .map((content) => ({
      content,
      duration: getTextDuration(content),
    }));
}

function splitMultiChapter(
  content: string,
): Array<{ content: string; duration: number }> {
  const paragraphs = content
    .split(/\r?\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return Array.from(
    { length: Math.ceil(paragraphs.length / 5) },
    (_, index) => {
      const segments = paragraphs.slice(index * 5, index * 5 + 5);
      return {
        content: segments.join('\n'),
        duration: segments.reduce(
          (total, text) => total + getTextDuration(text),
          0,
        ),
      };
    },
  );
}


function findParagraphAtTime(
  originSegments: BookChapterContent['originSegments'],
  roleSegments: ChapterData['roleSegments'],
  time: number,
) {
  let paragraphIndex = 0;
  let offset = Math.max(0, time);

  while (paragraphIndex < originSegments.length - 1) {
    const duration =
      roleSegments[paragraphIndex]?.duration ??
      originSegments[paragraphIndex].duration;

    if (offset < duration) break;

    offset -= duration;
    paragraphIndex += 1;
  }

  return { paragraphIndex, offset };
}

function getChapterDuration(data: ChapterData) {
  return data.chapter.originSegments.reduce(
    (total, origin, index) =>
      total + (data.roleSegments[index]?.duration ?? origin.duration),
    0,
  );
}

function getSinglePlaybackTime(
  data: ChapterData,
  uri: string,
  segmentTime: number,
): number | undefined {
  const segments = data.roleSegments as AudioRoleSegment[];
  const index = segments.findIndex((segment) => segment?.audio?.uri === uri);
  if (index < 0) return;

  return data.chapter.originSegments.slice(0, index).reduce(
    (time, origin, i) => time + (segments[i]?.duration ?? origin.duration),
    segmentTime,
  );
}

function getMultiPlaybackTime(
  data: ChapterData,
  uri: string,
  segmentTime: number,
): number | undefined {
  const batches = data.roleSegments as MultiRoleBatch[];
  let beforeBatch = 0;

  for (const [index, origin] of data.chapter.originSegments.entries()) {
    const batch = batches[index];
    let beforeSegment = 0;

    for (const segment of batch?.subSegment ?? []) {
      if (segment.audio?.uri === uri) {
        return beforeBatch + beforeSegment + segmentTime;
      }
      beforeSegment += segment.duration;
    }

    beforeBatch += batch?.duration ?? origin.duration;
  }
}

export function useListeningQueue({
  narrationMode,
  roleVoices,
  playbackRate,
}: {
  narrationMode: NarrationMode;
  roleVoices: Record<string, string>;
  playbackRate: number;
}) {
  const chapterData = useRef(new Map<number, ChapterData>());
  const playlist = useAudioPlaylist({ loop: 'none' });
  const playlistStatus = useAudioPlaylistStatus(playlist);
  const [currentChapterId, setCurrentChapterId] = useState<number | null>(null);
  const [playbackRequested, setPlaybackRequested] = useState(false);
  const [currentTime, setCurrentTime] = useState<number | null>(null);
  const [playlistTotalTime, setPlaylistTotalTime] = useState(0);
  const playVersion = useRef(0);
  const positionedVersion = useRef<number | null>(null);

  // 首次挂载时执行，之后每次入队数量变化再检查。
  useEffect(() => {
    trimAudioCache(playlist.sources.map((source) => source.uri));
  }, [playlistStatus.trackCount]);

  const addAudio = (audio: TtsAudio) => {
    playlist.add({ uri: audio.uri });
    setPlaylistTotalTime((total) => total + audio.duration);
  };

  const clear = () => {
    playVersion.current += 1;
    positionedVersion.current = null;
    playlist.clear();
    setPlaylistTotalTime(0);
    setCurrentTime(null);
  };

  const clearNarrationData = (mode: NarrationMode) => {
    clear();
    for (const data of chapterData.current.values()) {
      data.roleSegments
        .flatMap((segment) =>
          'subSegment' in segment ? segment.subSegment : [segment],
        )
        .forEach((segment) => {
          void deleteAudio(segment);
        });
      data.roleSegments = [];
      data.chapter.originSegments = mode === 'single'
        ? splitSingleChapter(data.chapter.content)
        : splitMultiChapter(data.chapter.content);
      data.duration = getChapterDuration(data);
    }
  };

  const bufferSingleAudio = (currentChapterId: number, currentTime: number) => {
    const data = chapterData.current.get(currentChapterId);
    if (!data) return;
    const version = playVersion.current;

    const { paragraphIndex, offset } = findParagraphAtTime(
      data.chapter.originSegments,
      data.roleSegments,
      Math.max(currentTime, playlistTotalTime),
    );

    const loadNext = (index: number, bufferedTime: number, offset = 0) => {
      const origin = data.chapter.originSegments[index];
      if (!origin) return;

      const task = loadSingleAudio(currentChapterId, index);
      if (!task) return;

      void task.then(() => {
        const audio = (data.roleSegments as AudioRoleSegment[])[index]?.audio;
        if (audio) releaseAudioFile(audio.uri);
        if (version !== playVersion.current) return;

        if (!audio) return;
        if (playlist.sources.some((source) => source.uri === audio.uri)) return;

        addAudio(audio);
      });

      const duration = data.roleSegments[index]?.duration ?? origin.duration;
      const expectedBuffer = bufferedTime + Math.max(0, duration - offset);
      if (expectedBuffer >= 10) return;

      loadNext(index + 1, expectedBuffer);
    };

    loadNext(
      paragraphIndex,
      Math.max(0, playlistTotalTime - currentTime),
      offset,
    );
  };

  const bufferMultiAudio = (currentChapterId: number, currentTime: number) => {
    const data = chapterData.current.get(currentChapterId);
    if (!data) return;
    const version = playVersion.current;
    const batches = data.roleSegments as MultiRoleBatch[];

    const { paragraphIndex, offset } = findParagraphAtTime(
      data.chapter.originSegments,
      batches,
      Math.max(currentTime, playlistTotalTime),
    );

    const loadNext = (
      batchIndex: number,
      segmentIndex: number,
      bufferedTime: number,
      offset = 0,
      previousAudioTask: Promise<unknown> = Promise.resolve(),
    ) => {
      // 立即发起角色分析，不等待上一段音频。
      const batch = analyzeMultiBatch(currentChapterId, batchIndex);
      if (!batch) return;

      void batch.audioTask!.then(() => {
        if (version !== playVersion.current) return;

        const segment = batch.subSegment[segmentIndex];
        if (!segment) {
          loadNext(batchIndex + 1, 0, bufferedTime, 0, previousAudioTask);
          return;
        }

        if (offset >= segment.duration) {
          loadNext(
            batchIndex,
            segmentIndex + 1,
            bufferedTime,
            offset - segment.duration,
            previousAudioTask,
          );
          return;
        }

        const task = loadMultiAudio(
          currentChapterId,
          batchIndex,
          segmentIndex,
          previousAudioTask,
        );
        if (!task) return;

        void task.then(() => {
          const audio = segment.audio;
          if (audio) releaseAudioFile(audio.uri);
          if (version !== playVersion.current) return;

          if (!audio) return;
          if (playlist.sources.some((source) => source.uri === audio.uri)) return;

          addAudio(audio);
        });

        const expectedBuffer =
          bufferedTime + Math.max(0, segment.duration - offset);
        if (expectedBuffer >= 30) return;

        // 与单音色相同：在音频 task.then 外安排下一段。
        loadNext(
          batchIndex,
          segmentIndex + 1,
          expectedBuffer,
          0,
          task,
        );
      });
    };

    loadNext(
      paragraphIndex,
      0,
      Math.max(0, playlistTotalTime - currentTime),
      offset,
    );
  };

  useEffect(() => {
    if (currentTime === null) return;
    if (
      playlistTotalTime >= currentTime + (narrationMode === 'multi' ? 30 : 10)
    ) return;
    if (currentChapterId === null) return;

    if (narrationMode === 'single') {
      bufferSingleAudio(currentChapterId, currentTime);
    } else {
      bufferMultiAudio(currentChapterId, currentTime);
    }
  }, [currentTime, playlistTotalTime, narrationMode]);


  const initChapter = (
    chapter: BookChapterContent,
    mode: NarrationMode = narrationMode,
  ) => {
    if (chapterData.current.has(chapter.chapter_id)) {
      return chapterData.current.get(chapter.chapter_id)!.duration;
    }

    chapter.originSegments = mode === 'single'
      ? splitSingleChapter(chapter.content)
      : splitMultiChapter(chapter.content);

    const data: ChapterData = {
      chapter,
      duration: 0,
      analysisStatus: 'loading',
      roleSegments: [],
    };
    data.duration = getChapterDuration(data);
    chapterData.current.set(chapter.chapter_id, data);
    return data.duration;
  };

  const loadSingleAudio = (chapterId: number, index: number) => {
    const data = chapterData.current.get(chapterId);
    const origin = data?.chapter.originSegments[index];
    if (!data || !origin) return;

    if (!data.roleSegments[index]) {
      data.roleSegments[index] = {
        type: 0,
        speaker: SINGLE_ROLE_SPEAKER,
        gender: 'unknown',
        text: origin.content,
        duration: origin.duration,
      };
    }

    const segment = data.roleSegments[index] as AudioRoleSegment;
    clearMissingAudio(segment);
    if (segment.audioTask) return segment.audioTask;

    const voice = roleVoices[segment.speaker];
    if (!voice) return;

    const task = (
      data.roleSegments[index - 1]?.audioTask ?? Promise.resolve()
    ).then(async () => {
      const result = await getAudio(segment, voice);
      segment.audio = result?.audio ?? null;
      segment.duration = result?.audio.duration ?? 0;
      data.duration = getChapterDuration(data);
    });

    segment.audioTask = task;
    return task;
  };

  const analyzeMultiBatch = (
    chapterId: number,
    batchIndex: number,
  ) => {
    const data = chapterData.current.get(chapterId);
    const origin = data?.chapter.originSegments[batchIndex];
    if (!data || !origin) return;

    const batches = data.roleSegments as MultiRoleBatch[];
    const batch = (batches[batchIndex] ??= {
      subSegment: [],
      duration: origin.duration,
    });
    batch.audioTask ??= analyzeChapterRoles([origin.content])
      .then(async (segments) => {
        batch.subSegment.push(...segments);
        await roleVoicesStore.addRoles(segments);
      });

    return batch;
  };

  const loadMultiAudio = (
    chapterId: number,
    batchIndex: number,
    segmentIndex: number,
    previousAudioTask: Promise<unknown>,
  ) => {
    const data = chapterData.current.get(chapterId);
    if (!data) return;

    const batch = analyzeMultiBatch(chapterId, batchIndex);
    if (!batch) return;

    const segment = batch.subSegment[segmentIndex];
    if (!segment) return;
    clearMissingAudio(segment);
    if (segment.audioTask) return segment.audioTask;

    segment.audioTask = Promise.all([
      previousAudioTask,
      batch.audioTask,
    ]).then(async () => {
      const voice = roleVoicesStore.multi[segment.speaker];
      if (!voice) return;

      const result = await getAudio(segment, voice);
      segment.audio = result?.audio ?? null;
      segment.duration = result?.audio.duration ?? 0;
      batch.duration = batch.subSegment.reduce(
        (total, segment) => total + segment.duration,
        0,
      );
      data.duration = getChapterDuration(data);
    });

    return segment.audioTask;
  };

  const play = useCallback(() => {
    setPlaybackRequested(true);
  }, []);

  useEffect(() => {
    if (!playbackRequested || currentTime === null) return;
    if (positionedVersion.current === playVersion.current) {
      if (
        !playlistStatus.playing &&
        !playlistStatus.isBuffering &&
        playlistStatus.duration > 0 &&
        playlistStatus.currentTime >= playlistStatus.duration - 0.02 &&
        playlistStatus.currentIndex + 1 < playlistStatus.trackCount
      ) {
        playlist.next();
      }
      playlist.play();
      return;
    }

    const data = chapterData.current.get(currentChapterId!);
    if (!data) return;

    const { paragraphIndex, offset } = findParagraphAtTime(
      data.chapter.originSegments,
      data.roleSegments,
      currentTime,
    );
    let audio: TtsAudio | null | undefined;
    let segmentTime = offset;

    if (narrationMode === 'single') {
      audio = (data.roleSegments as AudioRoleSegment[])[paragraphIndex]?.audio;
    } else {
      const batch = (data.roleSegments as MultiRoleBatch[])[paragraphIndex];
      if (!batch) return;

      for (const subSegment of batch.subSegment) {
        if (segmentTime < subSegment.duration) {
          audio = subSegment.audio;
          break;
        }
        segmentTime -= subSegment.duration;
      }
    }
    if (!audio) return;

    const index = playlist.sources.findIndex(
      (source) => source.uri === audio.uri,
    );
    if (index < 0) return;

    playlist.skipTo(index);
    positionedVersion.current = playVersion.current;
    void playlist.seekTo(segmentTime).then(() => {
      playlist.play();
    });
  }, [playbackRequested, playlistStatus.trackCount]);

  const pause = useCallback(() => {
    setPlaybackRequested(false);
    playlist.pause();
  }, [playlist]);

  const seekToProgress = useCallback(async (value: number) => {
    playVersion.current += 1;
    playlist.pause();
    const chapter = currentChapterId === null
      ? undefined
      : chapterData.current.get(currentChapterId);
    if (!chapter) return;
    setCurrentTime(
      Math.min(1, Math.max(0, value)) * chapter.duration,
    );
  }, [currentChapterId, playlist]);

  useEffect(() => {
    playlist.playbackRate = playbackRate;
  }, [playbackRate, playlist]);

  useEffect(() => {
    if (positionedVersion.current !== playVersion.current) return;
    if (currentChapterId === null) return;

    const data = chapterData.current.get(currentChapterId);
    const uri = playlist.sources[playlist.currentIndex]?.uri;
    if (!data || !uri) return;

    const time = narrationMode === 'single'
      ? getSinglePlaybackTime(data, uri, playlist.currentTime)
      : getMultiPlaybackTime(data, uri, playlist.currentTime);
    if (time === undefined) return;

    setCurrentTime(time);
  }, [playlistStatus.currentTime]);

  const activeChapter = currentChapterId === null
    ? undefined
    : chapterData.current.get(currentChapterId);
  const transcript = narrationMode === 'single'
    ? ((activeChapter?.roleSegments ?? []) as AudioRoleSegment[]).filter(Boolean)
    : ((activeChapter?.roleSegments ?? []) as MultiRoleBatch[])
        .flatMap((batch) => batch.subSegment);
  const currentUri = playlist.sources[playlistStatus.currentIndex]?.uri;
  const currentIndex = currentUri
    ? transcript.findIndex(
        (segment) => segment?.audio?.uri === currentUri,
      )
    : -1;
  const chapterDuration = activeChapter?.duration ?? 0;

  return {
    initChapter,
    clear,
    clearNarrationData,
    setCurrentChapterId,
    setCurrentTime,
    chapter: activeChapter?.chapter ?? null,
    roleSegments: activeChapter?.roleSegments ?? [],
    transcript,
    currentIndex,
    isPlaying: playbackRequested,
    isLoading: playbackRequested && !playlistStatus.playing,
    isRoleAnalysisLoading: activeChapter?.analysisStatus === 'loading',
    pause,
    play,
    seekToProgress,
    progress: {
      currentTime: currentTime ?? 0,
      duration: chapterDuration,
      segmentTime: Math.max(0, playlistStatus.currentTime),
      value: currentTime !== null && chapterDuration > 0
        ? Math.min(1, currentTime / chapterDuration)
        : 0,
    },
  };
}
