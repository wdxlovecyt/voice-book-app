import { Directory, File, Paths } from 'expo-file-system';

import type { TtsAudio } from './tts';

const MAX_AUDIO_CACHE_BYTES = 100 * 1024 * 1024;
const pendingAudioFiles = new Set<string>();

export function protectAudioFile(uri: string) {
  pendingAudioFiles.add(uri);
}

export function releaseAudioFile(uri: string) {
  pendingAudioFiles.delete(uri);
}

export function deleteAudioFile(uri: string): boolean {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
    pendingAudioFiles.delete(uri);
    return true;
  } catch {
    return false;
  }
}

export function trimAudioCache(protectedUris: (string | undefined)[]) {
  try {
    const directory = new Directory(Paths.document, 'speech');
    if (!directory.exists) return;

    let total = directory.size ?? 0;
    if (total <= MAX_AUDIO_CACHE_BYTES) return;

    const protectedFiles = new Set([
      ...protectedUris,
      ...pendingAudioFiles,
    ]);
    const files = directory.list()
      .filter((entry): entry is File => entry instanceof File)
      .filter((file) =>
        file.name.startsWith('speech-') && file.name.endsWith('.mp3'),
      )
      .map((file) => ({
        file,
        size: file.size,
        modified: file.lastModified ?? 0,
      }))
      .sort((a, b) => a.modified - b.modified);

    for (const { file, size } of files) {
      if (total <= MAX_AUDIO_CACHE_BYTES) break;
      if (protectedFiles.has(file.uri)) continue;
      if (deleteAudioFile(file.uri)) total -= size;
    }
  } catch {
    // 清理失败时留待下次检查，不中断播放。
  }
}

export function clearMissingAudio(segment: {
  audio?: TtsAudio | null;
  audioTask?: Promise<void>;
}) {
  if (!segment.audio || new File(segment.audio.uri).exists) return;

  segment.audio = undefined;
  segment.audioTask = undefined;
}

export async function deleteAudio(segment: {
  audio?: TtsAudio | null;
  audioTask?: Promise<void>;
}) {
  await segment.audioTask?.catch(() => undefined);

  if (segment.audio && !deleteAudioFile(segment.audio.uri)) return;

  segment.audio = undefined;
  segment.audioTask = undefined;
}
