import type { ReactNode } from 'react';
import { Text } from 'react-native-paper';

type ReaderTextProps = {
  children: ReactNode;
  fontSize: number;
  lineSpacing: number;
  paragraphSpacing: number;
};

export function ReaderText({
  children,
  fontSize,
  lineSpacing,
  paragraphSpacing,
}: ReaderTextProps) {
  return (
    <Text
      variant="bodyLarge"
      style={{
        fontSize,
        lineHeight: fontSize + lineSpacing,
        includeFontPadding: false,
        marginBottom: paragraphSpacing,
      }}>
      {children}
    </Text>
  );
}
