import { synthesizeSpeech, type TtsAudio } from './tts';

const API_BASE_URL = 'https://huangwu.xin';
const MAX_ROLE_ANALYSIS_BATCH_SIZE = 5;
const ROLE_ANALYSIS_CONCURRENCY = 3;

const CHARS_PER_SECOND = 4.5;

export function getTextDuration(content: string) {
  const text = content.replace(/\s/g, '');
  const spoken = text.replace(/[，、；：。！？…“”‘’]/g, '').length;
  const clauseCount = (text.match(/[，、；：]/g) ?? []).length;
  const sentenceCount = (text.match(/[。！？]/g) ?? []).length;
  const ellipsisCount = (text.match(/…+/g) ?? []).length;
  return spoken / CHARS_PER_SECOND
    + clauseCount * 0.15
    + sentenceCount * 0.4
    + ellipsisCount * 0.2;
}

export type ChapterRoleSegment = {
  type: 0 | 1 | 2;
  speaker: string;
  gender: 'male' | 'female' | 'unknown';
  text: string;
  duration: number;
};

type RoleAnalysisResponse = {
  segments: Array<Omit<ChapterRoleSegment, 'duration'>>;
};

type RoleBatchHandler = (segments: ChapterRoleSegment[]) => void;

export type ChapterSpeechSegment = ChapterRoleSegment & {
  audio: TtsAudio;
};

async function analyzeRoleBatch(
  content: string,
): Promise<ChapterRoleSegment[]> {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/novels/analyze-roles`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: content }),
    },
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail);
  }

  const result = (await response.json()) as RoleAnalysisResponse;

  if (!Array.isArray(result.segments) || result.segments.length === 0) {
    throw new Error('角色分析未返回可朗读的正文分段。');
  }

  return result.segments.map((segment) => ({
    ...segment,
    duration: getTextDuration(segment.text),
  }));
}

export async function analyzeChapterRoles(
  paragraphs: string[],
  onBatch?: RoleBatchHandler,
): Promise<ChapterRoleSegment[]> {

  if (!paragraphs.length) {
    throw new Error('章节正文为空，无法进行角色分析。');
  }

  const batches: string[] = [];
  for (
    let startIndex = 0;
    startIndex < paragraphs.length;
    startIndex += MAX_ROLE_ANALYSIS_BATCH_SIZE
  ) {
    batches.push(
      paragraphs
        .slice(startIndex, startIndex + MAX_ROLE_ANALYSIS_BATCH_SIZE)
        .join('\n'),
    );
  }

  const segments: ChapterRoleSegment[] = [];
  const batchResults: Array<ChapterRoleSegment[] | undefined> = [];
  let nextBatchIndex = 0;
  let nextResultIndex = 0;

  function flushOrderedResults() {
    while (true) {
      const batchSegments = batchResults[nextResultIndex];
      if (!batchSegments) {
        return;
      }

      batchResults[nextResultIndex] = undefined;
      nextResultIndex += 1;
      segments.push(...batchSegments);
      onBatch?.(batchSegments);
    }
  }

  async function analyzeWorker() {
    while (nextBatchIndex < batches.length) {
      const batchIndex = nextBatchIndex;
      nextBatchIndex += 1;

      batchResults[batchIndex] = await analyzeRoleBatch(batches[batchIndex]);
      flushOrderedResults();
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(ROLE_ANALYSIS_CONCURRENCY, batches.length) },
      analyzeWorker,
    ),
  );

  return segments;
}

export async function getAudio(
  segment: ChapterRoleSegment,
  voice: string,
): Promise<ChapterSpeechSegment | null> {
  const audio = await synthesizeSpeech({
    text: segment.text,
    voice,
    rate: '+0%',
    pitch: '+0Hz',
  }).catch(() => null);

  if (!audio) {
    return null;
  }

  return {
    ...segment,
    audio,
  };
}
