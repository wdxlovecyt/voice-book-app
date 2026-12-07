import {
  requireNativeComponent,
  type ColorValue,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export type NativePageTurnDirection = 'next' | 'previous';

export type NativePageTurnEvent = {
  direction: NativePageTurnDirection;
};

export type NativeBookPageViewProps = {
  currentChapterTitle: string;
  currentText: string;
  fontSize: number;
  lineSpacing: number;
  nextChapterTitle: string;
  nextPageTitle: string;
  nextText: string;
  onPageTap?: (
    event: NativeSyntheticEvent<Record<string, never>>,
  ) => void;
  onPageTurn?: (
    event: NativeSyntheticEvent<NativePageTurnEvent>,
  ) => void;
  pageBackgroundColor: ColorValue;
  pageTextColor: ColorValue;
  pageTitle: string;
  paragraphSpacing: number;
  previousChapterTitle: string;
  previousPageTitle: string;
  previousText: string;
  style?: StyleProp<ViewStyle>;
};

export const NativeBookPageView =
  requireNativeComponent<NativeBookPageViewProps>('BookPageView');
