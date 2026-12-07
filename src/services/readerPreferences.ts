import { File, Paths } from 'expo-file-system';

const DEFAULT_BRIGHTNESS = 1;
const DEFAULT_EYE_CARE = false;
const DEFAULT_FONT_SIZE = 16;
const DEFAULT_LINE_SPACING = 14;
const DEFAULT_PARAGRAPH_SPACING = 28;
const DEFAULT_READER_BACKGROUND: ReaderBackground = 'white';
const DEFAULT_READER_SPACING: ReaderSpacing = 'medium';
const MAX_LINE_SPACING = 28;
const MAX_PARAGRAPH_SPACING = 48;
const MAX_FONT_SIZE = 24;
const MIN_BRIGHTNESS = 0.2;
const MIN_FONT_SIZE = 14;
const MIN_LINE_SPACING = 8;
const MIN_PARAGRAPH_SPACING = 8;
const READER_TURN_MODES = [
  'scroll',
  'cover',
  'slide',
  'simulation',
] as const;
const DEFAULT_TURN_MODE: ReaderTurnMode = 'scroll';
const PREFERENCES_FILE = new File(Paths.document, 'reader-preferences.json');

export type ReaderTurnMode = (typeof READER_TURN_MODES)[number];
export type ReaderSpacing =
  | 'small'
  | 'medium'
  | 'large'
  | 'custom';
export type ReaderBackground =
  | 'white'
  | 'sepia'
  | 'green'
  | 'warm'
  | 'night';

type ReaderPreferences = {
  background?: unknown;
  brightness?: unknown;
  eyeCare?: unknown;
  fontSize?: unknown;
  lineSpacing?: unknown;
  paragraphSpacing?: unknown;
  spacingMode?: unknown;
  turnMode?: unknown;
};

function normalizeReaderBackground(value: unknown): ReaderBackground {
  return value === 'white' ||
    value === 'sepia' ||
    value === 'green' ||
    value === 'warm' ||
    value === 'night'
    ? value
    : DEFAULT_READER_BACKGROUND;
}

function normalizeBrightness(value: unknown) {
  if (typeof value !== 'number') {
    return DEFAULT_BRIGHTNESS;
  }

  return Math.min(1, Math.max(MIN_BRIGHTNESS, value));
}

function normalizeFontSize(value: unknown) {
  if (typeof value !== 'number') {
    return DEFAULT_FONT_SIZE;
  }

  return Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, Math.round(value)));
}

function normalizeLineSpacing(value: unknown) {
  if (typeof value !== 'number') {
    return DEFAULT_LINE_SPACING;
  }

  return Math.max(
    MIN_LINE_SPACING,
    Math.min(MAX_LINE_SPACING, Math.round(value)),
  );
}

function normalizeParagraphSpacing(value: unknown) {
  if (typeof value !== 'number') {
    return DEFAULT_PARAGRAPH_SPACING;
  }

  return Math.max(
    MIN_PARAGRAPH_SPACING,
    Math.min(MAX_PARAGRAPH_SPACING, Math.round(value)),
  );
}

function normalizeReaderSpacing(value: unknown): ReaderSpacing {
  if (value === 'compact') {
    return 'medium';
  }

  return value === 'small' ||
    value === 'medium' ||
    value === 'large' ||
    value === 'custom'
    ? value
    : DEFAULT_READER_SPACING;
}

async function readPreferences(): Promise<ReaderPreferences> {
  try {
    if (!PREFERENCES_FILE.exists) {
      return {};
    }

    return JSON.parse(await PREFERENCES_FILE.text()) as ReaderPreferences;
  } catch {
    return {};
  }
}

function writePreferences(preferences: ReaderPreferences) {
  PREFERENCES_FILE.create({ intermediates: true, overwrite: true });
  PREFERENCES_FILE.write(JSON.stringify(preferences));
}

export async function getReaderFontSize() {
  const preferences = await readPreferences();

  return normalizeFontSize(preferences.fontSize);
}

export async function saveReaderFontSize(fontSize: number) {
  const value = normalizeFontSize(fontSize);
  const preferences = await readPreferences();

  writePreferences({ ...preferences, fontSize: value });

  return value;
}

export async function getReaderSpacing() {
  const preferences = await readPreferences();

  return {
    lineSpacing: normalizeLineSpacing(preferences.lineSpacing),
    mode: normalizeReaderSpacing(preferences.spacingMode),
    paragraphSpacing: normalizeParagraphSpacing(
      preferences.paragraphSpacing,
    ),
  };
}

export async function saveReaderSpacing({
  lineSpacing,
  mode,
  paragraphSpacing,
}: {
  lineSpacing: number;
  mode: ReaderSpacing;
  paragraphSpacing: number;
}) {
  const preferences = await readPreferences();

  writePreferences({
    ...preferences,
    lineSpacing: normalizeLineSpacing(lineSpacing),
    paragraphSpacing: normalizeParagraphSpacing(paragraphSpacing),
    spacingMode: normalizeReaderSpacing(mode),
  });
}

export async function getReaderBrightness() {
  const preferences = await readPreferences();

  return normalizeBrightness(preferences.brightness);
}

export async function getReaderBackground() {
  const preferences = await readPreferences();

  return normalizeReaderBackground(preferences.background);
}

export async function saveReaderBackground(
  background: ReaderBackground,
) {
  const preferences = await readPreferences();

  writePreferences({
    ...preferences,
    background: normalizeReaderBackground(background),
  });
}

export async function saveReaderBrightness(brightness: number) {
  const value = normalizeBrightness(brightness);
  const preferences = await readPreferences();

  writePreferences({ ...preferences, brightness: value });

  return value;
}

export async function getReaderEyeCare() {
  const preferences = await readPreferences();

  return preferences.eyeCare === true ? true : DEFAULT_EYE_CARE;
}

export async function saveReaderEyeCare(eyeCare: boolean) {
  const preferences = await readPreferences();

  writePreferences({ ...preferences, eyeCare });

  return eyeCare;
}

export async function getReaderTurnMode() {
  const preferences = await readPreferences();

  return (
    READER_TURN_MODES.find(
      (mode) => mode === preferences.turnMode,
    ) ?? DEFAULT_TURN_MODE
  );
}

export async function saveReaderTurnMode(mode: ReaderTurnMode) {
  const preferences = await readPreferences();

  writePreferences({ ...preferences, turnMode: mode });
}
