// BloodIn — warm, human palette inspired by Ghanaian daylight and red earth.

export const Colors = {
  // ─── Brand ───────────────────────────────────────────────
  primary: {
    DEFAULT: '#A91F35',
    light: '#C94A5B',
    dark: '#79182A',
    subtle: '#F6E8E8',
    muted: '#D6A2A6',
  },

  // ─── Dark / Typography ──────────────────────────────────
  dark: {
    DEFAULT: '#202724',
    secondary: '#4F5A55',
    tertiary: '#717C75',
    muted: '#929B95',
  },

  // ─── Backgrounds ────────────────────────────────────────
  background: {
    DEFAULT: '#F7F4EE',
    secondary: '#EEEAE1',
    elevated: '#FFFEFA',
  },

  // ─── Surface ────────────────────────────────────────────
  surface: {
    DEFAULT: '#FFFEFA',
    secondary: '#F4F1EA',
    overlay: 'rgba(32, 39, 36, 0.56)',
  },

  // ─── Borders ────────────────────────────────────────────
  border: {
    DEFAULT: '#E1DDD3',
    light: '#EBE7DE',
    dark: '#CAC5BA',
    focus: '#A91F35',
  },

  // ─── Semantic ───────────────────────────────────────────
  semantic: {
    // Critical / Emergency — used sparingly for blood requests, safety
    critical: {
      DEFAULT: '#A91F35',
      light: '#F6E8E8',
      dark: '#79182A',
      text: '#A91F35',
    },
    // Success — verification, completed actions
    success: {
      DEFAULT: '#28745B',
      light: '#E8F2EC',
      dark: '#1E5D48',
      text: '#28745B',
    },
    // Warning — important notices, urgency
    warning: {
      DEFAULT: '#A56E22',
      light: '#F6F0E2',
      dark: '#765019',
      text: '#8B5D1B',
    },
    // Info — neutral information, guidance
    info: {
      DEFAULT: '#536D70',
      light: '#EAF0EF',
      dark: '#3C5558',
      text: '#3C5558',
    },
  },

  // ─── Verification Badge Colors ──────────────────────────
  verification: {
    human: '#28745B',
    identity: '#536D70',
    community: '#A56E22',
    organization: '#536D70',
    premium: '#A56E22',
  },

  // ─── Blood Group Colors (subtle, purposeful) ───────────
  bloodGroup: {
    'A+': '#9B3F48',
    'A-': '#7D2D37',
    'B+': '#386A81',
    'B-': '#2E566B',
    'AB+': '#6F4D78',
    'AB-': '#573D61',
    'O+': '#28745B',
    'O-': '#1E5D48',
  },

  // ─── Orbit-specific Colors ─────────────────────────────
  orbit: {
    background: '#F2EFE7',
    ring: 'rgba(169, 31, 53, 0.18)',
    ringActive: 'rgba(169, 31, 53, 0.34)',
    node: '#FFFEFA',
    nodeBorder: '#A91F35',
    connectionLine: 'rgba(83, 109, 112, 0.17)',
    glow: 'rgba(169, 31, 53, 0.08)',
    centerRing: '#A91F35',
  },

  // ─── Utility ────────────────────────────────────────────
  white: '#FFFEFA',
  black: '#202724',
  transparent: 'transparent',

  // ─── Premium ───────────────────────────────────────────
  premium: '#A56E22',
  ghanaGreen: '#28745B',
  ghanaGold: '#A56E22',
} as const;

// Type for accessing color paths
export type ColorToken = typeof Colors;

// ─── Compatibility aliases ─────────────────────────────────
// Used by screens/components that reference a lowercase `colors` design system.
export const colors = {
  primary: { default: Colors.primary.DEFAULT, light: Colors.primary.light, dark: Colors.primary.dark },
  background: { default: Colors.background.DEFAULT, card: Colors.surface.DEFAULT, secondary: Colors.background.secondary },
  border: { default: Colors.border.DEFAULT, light: Colors.border.light, dark: Colors.border.dark },
  surface: { default: Colors.surface.DEFAULT, secondary: Colors.surface.secondary },
  dark: { default: Colors.dark.DEFAULT, secondary: Colors.dark.secondary, tertiary: Colors.dark.tertiary },
  status: {
    error: Colors.semantic.critical.DEFAULT,
    success: Colors.semantic.success.DEFAULT,
    warning: Colors.semantic.warning.DEFAULT,
    info: Colors.semantic.info.DEFAULT,
  },
  text: {
    primary: Colors.dark.DEFAULT,
    secondary: Colors.dark.secondary,
    tertiary: Colors.dark.tertiary,
    inverse: Colors.white,
  },
} as const;
