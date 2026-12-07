import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import Slider from '@react-native-community/slider';
import {
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  UIManager,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
} from 'react-native-reanimated';
import {
  ActivityIndicator,
  Appbar,
  Button,
  IconButton,
  MD3DarkTheme,
  MD3LightTheme,
  Menu,
  PaperProvider,
  ProgressBar,
  SegmentedButtons,
  Switch,
  Text,
} from 'react-native-paper';

import { useBookshelf } from '../../../../src/contexts/bookshelf';
import { useListeningPlayer } from '../../../../src/contexts/listening';
import { CoverReader } from '../../../../src/components/reader/CoverReader';
import { ScrollReader } from '../../../../src/components/reader/ScrollReader';
import { SlideReader } from '../../../../src/components/reader/SlideReader';
import { SimulationReader } from '../../../../src/components/reader/SimulationReader';
import { useCoverReader } from '../../../../src/hooks/useCoverReader';
import { useReaderChapters } from '../../../../src/hooks/useReaderChapters';
import { useSlideReader } from '../../../../src/hooks/useSlideReader';
import { useSimulationReader } from '../../../../src/hooks/useSimulationReader';
import { useScrollReader } from '../../../../src/hooks/useScrollReader';
import {
  getReaderBackground,
  getReaderBrightness,
  getReaderEyeCare,
  getReaderFontSize,
  getReaderSpacing,
  getReaderTurnMode,
  saveReaderBackground,
  saveReaderBrightness,
  saveReaderEyeCare,
  saveReaderFontSize,
  saveReaderSpacing,
  saveReaderTurnMode,
  type ReaderBackground,
  type ReaderSpacing,
  type ReaderTurnMode,
} from '../../../../src/services/readerPreferences';

const READER_BACKGROUND_COLOR = '#ffffff';
const NIGHT_READER_BACKGROUND_COLOR = '#1c1b1f';
const READER_BACKGROUND_COLORS: Record<ReaderBackground, string> = {
  green: '#e5efdf',
  night: NIGHT_READER_BACKGROUND_COLOR,
  sepia: '#f4e4c9',
  warm: '#fbf6ea',
  white: READER_BACKGROUND_COLOR,
};
const READER_BACKGROUND_OPTIONS: Array<{
  color: string;
  label: string;
  value: ReaderBackground;
}> = [
  { color: '#ffffff', label: '白色', value: 'white' },
  { color: '#f4e4c9', label: '米黄', value: 'sepia' },
  { color: '#e5efdf', label: '浅绿', value: 'green' },
  { color: '#fbf6ea', label: '暖白', value: 'warm' },
  { color: '#1c1b1f', label: '黑夜', value: 'night' },
];
const READER_SPACING_PRESETS: Record<
  Exclude<ReaderSpacing, 'custom'>,
  { lineSpacing: number; paragraphSpacing: number }
> = {
  small: { lineSpacing: 10, paragraphSpacing: 18 },
  medium: { lineSpacing: 14, paragraphSpacing: 28 },
  large: { lineSpacing: 18, paragraphSpacing: 36 },
};
const READER_SPACING_OPTIONS: Array<{
  label: string;
  value: ReaderSpacing;
}> = [
  { label: '小', value: 'small' },
  { label: '中', value: 'medium' },
  { label: '大', value: 'large' },
  { label: '自定义', value: 'custom' },
];
const simulationAvailable =
  Platform.OS === 'android' &&
  UIManager.getViewManagerConfig('BookPageView') !== null;

export default function ReaderScreen() {
  const {
    source,
    bookId,
    chapterId: initialChapterId,
    initialOffset,
    initialProgressUnit,
    sources,
  } =
    useLocalSearchParams<{
      source: string;
      bookId: string;
      chapterId?: string;
      initialOffset?: string;
      initialProgressUnit?: 'pixel' | 'ratio';
      sources?: string;
    }>();
  const [showControls, setShowControls] = useState(false);
  const controlsProgress = useDerivedValue(() =>
    withSpring(
      showControls ? 1 : 0,
      showControls
        ? { damping: 22, stiffness: 180, mass: 0.8 }
        : { damping: 24, stiffness: 220, mass: 0.7 },
    ),
  );
  const topControlsStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: `${(controlsProgress.value - 1) * 100}%` }],
  }));
  const bottomControlsStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: `${(1 - controlsProgress.value) * 100}%` }],
  }));
  const [showSettings, setShowSettings] = useState(false);
  const [eyeCare, setEyeCare] = useState(false);
  const [brightness, setBrightness] = useState(1);
  const [readerBackground, setReaderBackground] =
    useState<ReaderBackground>('white');
  const [moreVisible, setMoreVisible] = useState(false);
  const [turnMode, setTurnMode] = useState<ReaderTurnMode>('scroll');
  const [fontSize, setFontSize] = useState(16);
  const [spacingMode, setSpacingMode] =
    useState<ReaderSpacing>('medium');
  const [lineSpacing, setLineSpacing] = useState(14);
  const [paragraphSpacing, setParagraphSpacing] = useState(28);
  const [listeningStart, setListeningStart] = useState({
    chapterId: Math.max(1, Number(initialChapterId) || 1),
    offset: 0,
  });
  const { updateReadingProgress } = useBookshelf();
  const { setFloatingPlayerVisible, startListening } = useListeningPlayer();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const isNightMode = readerBackground === 'night';
  const readerBackgroundColor = isNightMode
    ? READER_BACKGROUND_COLORS.night
    : eyeCare
      ? '#f6f0dc'
      : READER_BACKGROUND_COLORS[readerBackground];

  useEffect(() => {
    setFloatingPlayerVisible(showControls);

    return () => setFloatingPlayerVisible(true);
  }, [setFloatingPlayerVisible, showControls]);

  useEffect(() => {
    void Promise.all([
      getReaderBackground(),
      getReaderBrightness(),
      getReaderEyeCare(),
      getReaderFontSize(),
      getReaderSpacing(),
      getReaderTurnMode(),
    ]).then(
      ([
        savedBackground,
        savedBrightness,
        savedEyeCare,
        savedFontSize,
        savedSpacing,
        savedTurnMode,
      ]) => {
        setReaderBackground(savedBackground);
        setBrightness(savedBrightness);
        setEyeCare(savedEyeCare);
        setFontSize(savedFontSize);
        setSpacingMode(savedSpacing.mode);
        setLineSpacing(savedSpacing.lineSpacing);
        setParagraphSpacing(savedSpacing.paragraphSpacing);
        setTurnMode(
          savedTurnMode === 'simulation' && !simulationAvailable
            ? 'scroll'
            : savedTurnMode,
        );
      },
    );
  }, []);

  const readerChapters = useReaderChapters({
    bookId,
    initialChapterId,
    source,
  });
  const { chapter, chapters, currentChapterId, error } = readerChapters;

  useEffect(() => {
    if (chapter) {
      setListeningStart({ chapterId: chapter.chapter_id, offset: 0 });
    }
  }, [chapter]);

  const scrollReader = useScrollReader({
    bookId,
    chapter,
    chapters,
    currentChapterId,
    followChapter: readerChapters.followChapter,
    initialOffset,
    initialProgressUnit,
    onProgress: (chapterId, progress) => {
      updateReadingProgress(source, bookId, chapterId, progress);
      setListeningStart({ chapterId, offset: progress });
    },
    replaceChapter: readerChapters.replaceChapter,
    source,
  });
  const slideReader = useSlideReader({
    chapter,
    chapters,
    currentChapterId,
    followChapter: readerChapters.followChapter,
    initialOffset,
    initialProgressUnit,
    onProgress: (chapterId, progress) => {
      updateReadingProgress(source, bookId, chapterId, progress);
      setListeningStart({ chapterId, offset: progress });
    },
    pageStyleKey: `${fontSize}-${lineSpacing}-${paragraphSpacing}`,
    replaceChapter: readerChapters.replaceChapter,
    windowWidth,
  });
  const coverReader = useCoverReader({
    chapter: turnMode === 'cover' ? chapter : null,
    chapters: turnMode === 'cover' ? chapters : [],
    currentChapterId,
    followChapter: readerChapters.followChapter,
    initialOffset,
    initialProgressUnit,
    onProgress: (chapterId, progress) => {
      updateReadingProgress(source, bookId, chapterId, progress);
      setListeningStart({ chapterId, offset: progress });
    },
    pageStyleKey: `${fontSize}-${lineSpacing}-${paragraphSpacing}`,
    replaceChapter: readerChapters.replaceChapter,
    windowWidth,
  });
  const simulationReader = useSimulationReader({
    chapter: turnMode === 'simulation' ? chapter : null,
    chapters: turnMode === 'simulation' ? chapters : [],
    currentChapterId,
    followChapter: readerChapters.followChapter,
    initialOffset,
    initialProgressUnit,
    onProgress: (chapterId, progress) => {
      updateReadingProgress(source, bookId, chapterId, progress);
      setListeningStart({ chapterId, offset: progress });
    },
    pageStyleKey: `${fontSize}-${lineSpacing}-${paragraphSpacing}`,
    replaceChapter: readerChapters.replaceChapter,
  });
  const jumpToChapter =
    turnMode === 'scroll'
      ? scrollReader.jumpToChapter
      : turnMode === 'slide'
        ? slideReader.jumpToChapter
        : turnMode === 'simulation'
          ? simulationReader.jumpToChapter
          : coverReader.jumpToChapter;
  const displayedChapter =
    turnMode === 'scroll'
      ? scrollReader.visibleChapter ?? chapter
      : chapter;

  function updateFontSize(delta: number) {
    setFontSize((size) => {
      const nextSize = Math.max(14, Math.min(24, size + delta));

      void saveReaderFontSize(nextSize);

      return nextSize;
    });
  }

  function updateTurnMode(nextTurnMode: ReaderTurnMode) {
    setTurnMode(nextTurnMode);
    void saveReaderTurnMode(nextTurnMode);
  }

  function updateEyeCare(enabled: boolean) {
    setEyeCare(enabled);
    void saveReaderEyeCare(enabled);
  }

  function updateReaderBackground(background: ReaderBackground) {
    setReaderBackground(background);
    void saveReaderBackground(background);
  }

  function updateReaderSpacing(mode: ReaderSpacing) {
    const preset =
      mode === 'custom' ? null : READER_SPACING_PRESETS[mode];
    const nextLineSpacing = preset?.lineSpacing ?? lineSpacing;
    const nextParagraphSpacing =
      preset?.paragraphSpacing ?? paragraphSpacing;

    setSpacingMode(mode);
    setLineSpacing(nextLineSpacing);
    setParagraphSpacing(nextParagraphSpacing);
    void saveReaderSpacing({
      lineSpacing: nextLineSpacing,
      mode,
      paragraphSpacing: nextParagraphSpacing,
    });
  }


  return (
    <PaperProvider theme={isNightMode ? MD3DarkTheme : MD3LightTheme}>
      <View
        style={[styles.screen, { backgroundColor: readerBackgroundColor }]}>
      <StatusBar
        animated
        hidden
      />

      <View
        style={[
          styles.readerContent,
          { backgroundColor: readerBackgroundColor },
        ]}>
        {!chapter && !error ? (
          <View style={styles.loading}>
            <ActivityIndicator />
          </View>
        ) : error ? (
          <Text style={styles.feedback}>{error}</Text>
        ) : chapter ? (
          <>
            {turnMode === 'scroll' ? (
              <ScrollReader
                chapter={chapter}
                chapters={chapters}
                fontSize={fontSize}
                lineSpacing={lineSpacing}
                onPress={() => {
                  console.info('[ReaderMenu] press', turnMode, Date.now());
                  setShowControls((visible) => !visible);
                  setShowSettings(false);
                }}
                paragraphSpacing={paragraphSpacing}
                reader={scrollReader}
              />
            ) : turnMode === 'slide' ? (
              <SlideReader
                fontSize={fontSize}
                lineSpacing={lineSpacing}
                onPress={() => {
                  console.info('[ReaderMenu] press', turnMode, Date.now());
                  setShowControls((visible) => !visible);
                  setShowSettings(false);
                }}
                paragraphSpacing={paragraphSpacing}
                reader={slideReader}
                renderKey={`slide-${currentChapterId}-${fontSize}-${lineSpacing}-${paragraphSpacing}-${windowWidth}-${windowHeight}`}
                windowWidth={windowWidth}
              />
            ) : turnMode === 'simulation' ? (
              <SimulationReader
                backgroundColor={readerBackgroundColor}
                fontSize={fontSize}
                lineSpacing={lineSpacing}
                onPress={() => {
                  console.info('[ReaderMenu] press', turnMode, Date.now());
                  setShowControls((visible) => !visible);
                  setShowSettings(false);
                }}
                pageTextColor={isNightMode ? '#f4f4f5' : '#262626'}
                paragraphSpacing={paragraphSpacing}
                reader={simulationReader}
                windowWidth={windowWidth}
              />
            ) : (
              <CoverReader
                backgroundColor={readerBackgroundColor}
                fontSize={fontSize}
                lineSpacing={lineSpacing}
                onPress={() => {
                  console.info('[ReaderMenu] press', turnMode, Date.now());
                  setShowControls((visible) => !visible);
                  setShowSettings(false);
                }}
                paragraphSpacing={paragraphSpacing}
                reader={coverReader}
                renderKey={`cover-${currentChapterId}-${fontSize}-${lineSpacing}-${paragraphSpacing}-${windowWidth}-${windowHeight}`}
                windowWidth={windowWidth}
              />
            )}

          <View
            pointerEvents="none"
            style={[
              styles.brightnessMask,
              { opacity: 1 - brightness },
            ]}
          />

            <Animated.View
              pointerEvents={showControls ? 'auto' : 'none'}
              importantForAccessibility={showControls ? 'auto' : 'no-hide-descendants'}
              style={[
                styles.navigation,
                { backgroundColor: readerBackgroundColor },
                bottomControlsStyle,
              ]}>
              {showSettings ? (
                <View style={styles.settingsPanel}>
                  <View style={styles.settingsRow}>
                    <Text style={styles.settingLabel}>亮度</Text>
                    <Slider
                      maximumTrackTintColor="#c7c7c7"
                      minimumTrackTintColor="#6750a4"
                      minimumValue={0.2}
                      onValueChange={setBrightness}
                      onSlidingComplete={(value) =>
                        void saveReaderBrightness(value)
                      }
                      style={styles.brightnessBar}
                      thumbTintColor="#6750a4"
                      value={brightness}
                    />
                    <Text>护眼模式</Text>
                    <Switch
                      value={eyeCare}
                      onValueChange={updateEyeCare}
                    />
                  </View>
                  <View style={styles.settingsRow}>
                    <Text style={styles.settingLabel}>字号</Text>
                    <IconButton
                      icon="format-font-size-decrease"
                      iconColor="#332e25"
                      mode="contained-tonal"
                      onPress={() => updateFontSize(-1)}
                      size={22}
                      style={styles.fontSizeButton}
                    />
                    <Text style={styles.fontSizeValue}>{fontSize}</Text>
                    <IconButton
                      icon="format-font-size-increase"
                      iconColor="#332e25"
                      mode="contained-tonal"
                      onPress={() => updateFontSize(1)}
                      size={22}
                      style={styles.fontSizeButton}
                    />
                  </View>
                  <View style={styles.settingsRow}>
                    <Text style={styles.settingLabel}>背景</Text>
                    <View style={styles.backgroundOptions}>
                      {READER_BACKGROUND_OPTIONS.map((option) => (
                        <Pressable
                          accessibilityLabel={option.label}
                          accessibilityRole="button"
                          accessibilityState={{
                            selected: readerBackground === option.value,
                          }}
                          key={option.value}
                          onPress={() =>
                            updateReaderBackground(option.value)
                          }
                          style={[
                            styles.backgroundOption,
                            { backgroundColor: option.color },
                            readerBackground === option.value
                              ? styles.backgroundOptionSelected
                              : null,
                          ]}
                        />
                      ))}
                    </View>
                  </View>
                  <View style={styles.settingsRow}>
                    <Text style={styles.settingLabel}>翻页</Text>
                    <SegmentedButtons<ReaderTurnMode>
                      buttons={[
                        { label: '上下', value: 'scroll' },
                        { label: '覆盖', value: 'cover' },
                        { label: '平移', value: 'slide' },
                        ...(simulationAvailable
                          ? [{ label: '仿真', value: 'simulation' as const }]
                          : []),
                      ]}
                      density="small"
                      onValueChange={updateTurnMode}
                      style={styles.turnModeSelector}
                      value={turnMode}
                    />
                  </View>
                  <View style={styles.spacingSettings}>
                    <View style={styles.settingsRow}>
                      <Text style={styles.spacingSettingLabel}>
                        行段间距
                      </Text>
                      <SegmentedButtons<ReaderSpacing>
                        buttons={READER_SPACING_OPTIONS.map((option) => ({
                          ...option,
                          labelStyle: styles.spacingOptionLabel,
                          style: styles.spacingOption,
                        }))}
                        density="small"
                        onValueChange={updateReaderSpacing}
                        style={styles.spacingSelector}
                        value={spacingMode}
                      />
                    </View>
                    {spacingMode === 'custom' ? (
                      <View style={styles.customSpacingControls}>
                        <View style={styles.customSpacingRow}>
                          <Text style={styles.customSpacingLabel}>
                            行距
                          </Text>
                          <Slider
                            maximumValue={28}
                            minimumValue={8}
                            onValueChange={setLineSpacing}
                            onSlidingComplete={(value) =>
                              void saveReaderSpacing({
                                lineSpacing: value,
                                mode: 'custom',
                                paragraphSpacing,
                              })
                            }
                            step={1}
                            style={styles.customSpacingSlider}
                            value={lineSpacing}
                          />
                          <Text style={styles.customSpacingValue}>
                            {lineSpacing}
                          </Text>
                        </View>
                        <View style={styles.customSpacingRow}>
                          <Text style={styles.customSpacingLabel}>
                            段距
                          </Text>
                          <Slider
                            maximumValue={48}
                            minimumValue={8}
                            onValueChange={setParagraphSpacing}
                            onSlidingComplete={(value) =>
                              void saveReaderSpacing({
                                lineSpacing,
                                mode: 'custom',
                                paragraphSpacing: value,
                              })
                            }
                            step={1}
                            style={styles.customSpacingSlider}
                            value={paragraphSpacing}
                          />
                          <Text style={styles.customSpacingValue}>
                            {paragraphSpacing}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                </View>
              ) : (
                <View style={styles.chapterControls}>
                  <Button
                    compact
                    disabled={chapter.chapter_id <= 1}
                    mode="text"
                    onPress={() => jumpToChapter(chapter.chapter_id - 1)}>
                    上一章
                  </Button>
                  <View style={styles.chapterProgress}>
                    <ProgressBar
                      progress={chapter.chapter_id / chapter.total_chapters}
                    />
                  </View>
                  <Button
                    compact
                    disabled={chapter.chapter_id >= chapter.total_chapters}
                    mode="text"
                    onPress={() => jumpToChapter(chapter.chapter_id + 1)}>
                    下一章
                  </Button>
                </View>
              )}
              <View style={styles.readerActions}>
                <View style={styles.readerAction}>
                  <IconButton
                    icon="format-list-bulleted"
                    onPress={() =>
                      router.push({
                        pathname: '/book/[source]/[bookId]/chapters',
                        params: {
                          source,
                          bookId,
                          sources: sources ?? '[]',
                          currentChapterId: String(chapter.chapter_id),
                        },
                      })
                    }
                  />
                  <Text variant="bodySmall">目录</Text>
                </View>
                <View style={styles.readerAction}>
                  <IconButton
                    icon="headphones"
                    onPress={() => {
                      void startListening({
                        source,
                        bookId,
                        chapterId: listeningStart.chapterId,
                        startOffset: listeningStart.offset,
                      });
                      router.push('/listen');
                    }}
                  />
                  <Text variant="bodySmall">朗读</Text>
                </View>
                <View style={styles.readerAction}>
                  <IconButton
                    icon="swap-horizontal"
                    onPress={() =>
                      router.push({
                        pathname: '/book/[source]/[bookId]/sources',
                        params: { source, bookId, sources: sources ?? '[]' },
                      })
                    }
                  />
                  <Text variant="bodySmall">切换</Text>
                </View>
                <View style={styles.readerAction}>
                  <IconButton
                    icon="cog-outline"
                    onPress={() => setShowSettings((visible) => !visible)}
                  />
                  <Text variant="bodySmall">设置</Text>
                </View>
              </View>
            </Animated.View>
          </>
        ) : null}
      </View>

      {chapter ? (
        <Animated.View
          pointerEvents={showControls ? 'auto' : 'none'}
          importantForAccessibility={showControls ? 'auto' : 'no-hide-descendants'}
          style={[styles.topPanel, topControlsStyle]}>
          <Appbar.Header style={{ backgroundColor: readerBackgroundColor }}>
            <Appbar.Action
              accessibilityLabel="返回"
              icon="chevron-left"
              isLeading
              onPress={() => router.back()}
              size={20}
            />
            <Appbar.Content
              title={displayedChapter?.title ?? '阅读'}
              titleStyle={styles.topPanelTitle}
            />
            <Appbar.Action
              accessibilityLabel={isNightMode ? '日间模式' : '夜间模式'}
              icon={isNightMode ? 'white-balance-sunny' : 'weather-night'}
              onPress={() =>
                updateReaderBackground(isNightMode ? 'white' : 'night')
              }
            />
            <Menu
              anchor={
                <Appbar.Action
                  accessibilityLabel="更多"
                  icon="dots-horizontal"
                  onPress={() => setMoreVisible(true)}
                />
              }
              onDismiss={() => setMoreVisible(false)}
              visible={moreVisible}>
              <Menu.Item
                leadingIcon="book-open-variant"
                onPress={() => {
                  setMoreVisible(false);
                  router.push({
                    pathname: '/book/[source]/[bookId]',
                    params: { source, bookId, sources: sources ?? '[]' },
                  });
                }}
                title="书本详情"
              />
            </Menu>
          </Appbar.Header>
        </Animated.View>
      ) : null}
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  readerContent: {
    flex: 1,
  },
  brightnessMask: {
    backgroundColor: '#000000',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  navigation: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    bottom: 0,
    gap: 8,
    left: 0,
    paddingHorizontal: 8,
    paddingVertical: 16,
    position: 'absolute',
    right: 0,
    zIndex: 1,
  },
  chapterControls: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  chapterProgress: {
    flex: 1,
  },
  readerActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  readerAction: {
    alignItems: 'center',
  },
  settingsPanel: {
    gap: 24,
    paddingHorizontal: 12,
    width: '100%',
  },
  settingsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  settingLabel: {
    width: 32,
  },
  fontSizeButton: {
    borderRadius: 22,
    flex: 1,
    height: 32,
    margin: 0,
  },
  fontSizeValue: {
    fontSize: 18,
    minWidth: 40,
    textAlign: 'center',
  },
  backgroundOptions: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  backgroundOption: {
    borderColor: 'rgba(0, 0, 0, 0.12)',
    borderRadius: 16,
    borderWidth: 1,
    height: 32,
    width: 32,
  },
  backgroundOptionSelected: {
    borderColor: '#5c4d37',
    borderWidth: 2,
  },
  turnModeSelector: {
    flex: 1,
  },
  spacingSettings: {
    gap: 12,
    width: '100%',
  },
  spacingSettingLabel: {
    width: 64,
  },
  spacingSelector: {
    flex: 1,
  },
  spacingOption: {
    flex: 1,
    minWidth: 0,
  },
  spacingOptionLabel: {
    fontSize: 12,
    marginHorizontal: 0,
  },
  customSpacingControls: {
    gap: 12,
  },
  customSpacingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  customSpacingLabel: {
    width: 32,
  },
  customSpacingSlider: {
    flex: 1,
  },
  customSpacingValue: {
    minWidth: 28,
    textAlign: 'right',
  },
  brightnessBar: {
    flex: 1,
  },
  topPanel: {
    elevation: 4,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 1,
  },
  topPanelTitle: {
    fontSize: 20,
  },
  loading: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  feedback: {
    alignSelf: 'center',
    marginTop: 24,
  },
});
