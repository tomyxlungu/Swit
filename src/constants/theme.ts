import { MD3DarkTheme } from 'react-native-paper';

export const SWIT_COLORS = {
  carbon: '#101114',
  electric: '#2547e8',
  lime: '#c6f04a',
  mist: '#eef0f2',
  muted: '#a3aab3',
  steel: '#202329',
  steelRaised: '#292d34',
  violet: '#a88be8',
  outline: '#383d45',
} as const;

export const SWIT_PAPER_THEME = {
  ...MD3DarkTheme,
  roundness: 18,
  colors: {
    ...MD3DarkTheme.colors,
    primary: SWIT_COLORS.electric,
    onPrimary: '#ffffff',
    primaryContainer: '#21388f',
    onPrimaryContainer: SWIT_COLORS.mist,
    secondary: SWIT_COLORS.violet,
    onSecondary: SWIT_COLORS.carbon,
    secondaryContainer: '#332a43',
    onSecondaryContainer: SWIT_COLORS.mist,
    tertiary: SWIT_COLORS.lime,
    onTertiary: SWIT_COLORS.carbon,
    background: SWIT_COLORS.carbon,
    onBackground: SWIT_COLORS.mist,
    surface: SWIT_COLORS.steel,
    onSurface: SWIT_COLORS.mist,
    surfaceVariant: SWIT_COLORS.steelRaised,
    onSurfaceVariant: SWIT_COLORS.muted,
    outline: '#68717d',
    outlineVariant: SWIT_COLORS.outline,
  },
};
