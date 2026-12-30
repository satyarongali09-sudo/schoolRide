/**
 * SchoolRide Vector Icon Primitive
 * Standardizes Ionicons usage across all screens so raw emojis are never used in UI controls.
 */

import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

export type AppIconName = React.ComponentProps<typeof Ionicons>['name'];

interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 20,
  color = colors.textPrimary,
}) => {
  return <Ionicons name={name} size={size} color={color} />;
};
