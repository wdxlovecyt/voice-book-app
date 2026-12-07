import type { ChapterRoleSegment } from '../services/chapterSpeech';
import type { NarrationMode } from '../services/listeningProgress';
import { listTtsVoices } from '../services/tts';
import type { TtsVoice } from '../types/tts';

export const roleVoicesStore = {
  voices: [] as TtsVoice[],
  voicesTask: null as Promise<TtsVoice[]> | null,

  loadVoices() {
    this.voicesTask ??= listTtsVoices().then((voices) => {
      this.voices = voices;
      return voices;
    });
    return this.voicesTask;
  },

  mode: 'single' as NarrationMode,
  single: {} as Record<string, string>,
  multi: {} as Record<string, string>,

  async addRoles(segments: ChapterRoleSegment[]) {
    await this.voicesTask;

    for (const segment of segments) {
      if (this.multi[segment.speaker]) continue;

      this.multi[segment.speaker] =
        this.voices.find(
          (voice) =>
            voice.gender.toLowerCase() ===
            (segment.gender === 'female' ? 'female' : 'male'),
        )?.name ?? this.voices[0]?.name ?? 'zh-CN-XiaoxiaoNeural';
    }
  },

  setMode(mode: NarrationMode) {
    this.mode = mode;
  },

  setVoices(mode: NarrationMode, voices: Record<string, string>) {
    this[mode] = voices;
  },

  setVoice(speaker: string, voice: string) {
    this[this.mode][speaker] = voice;
  },

  getVoice(speaker: string) {
    return this[this.mode][speaker];
  },
};
