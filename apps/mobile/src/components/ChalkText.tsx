/**
 * SchoolRide Chalkboard Handwriting Typography Wrappers (`Schoolbell`)
 * Ensures every screen and input renders consistently in the bundled Schoolbell font.
 * Strips synthetic bold weights on Android because Schoolbell-Regular.ttf is single-weight
 * (custom single-weight fonts fall back to system Roboto if fontWeight >= 600 on Android).
 */

import React from 'react';
import {
  Platform,
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';

export const CHALK_FONT_FAMILY = 'Schoolbell';

export const Text: React.FC<TextProps> = ({ style, ...rest }) => {
  const flat = StyleSheet.flatten(style);
  return (
    <RNText
      {...rest}
      style={[
        flat,
        {
          fontFamily: CHALK_FONT_FAMILY,
          ...(Platform.OS === 'android' ? { fontWeight: 'normal' as const } : {}),
        },
      ]}
    />
  );
};

export const TextInput = React.forwardRef<
  React.ComponentRef<typeof RNTextInput>,
  TextInputProps
>(
  ({ style, ...rest }, ref) => {
    const flat = StyleSheet.flatten(style);
    return (
      <RNTextInput
        ref={ref}
        {...rest}
        style={[
          flat,
          {
            fontFamily: CHALK_FONT_FAMILY,
            ...(Platform.OS === 'android' ? { fontWeight: 'normal' as const } : {}),
          },
        ]}
      />
    );
  }
);

TextInput.displayName = 'ChalkTextInput';
