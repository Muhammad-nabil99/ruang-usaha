export type ThemeColorId =
  | 'blue'
  | 'pink'
  | 'emerald'
  | 'indigo'
  | 'orange'
  | 'teal'
  | 'red'
  | 'amber'
  | 'cyan'
  | 'slate';

export type ThemeStyleMode = 'gradient' | 'solid';

export interface AppThemeConfig {
  colorId: ThemeColorId;
  mode: ThemeStyleMode;
}

export interface ThemeColorPreset {
  id: ThemeColorId;
  name: string;
  primary: string;
  primaryHover: string;
  primaryRgb: string;
  gradientPair: string;
  gradientPairRgb: string;
  softA: string;
  softB: string;
  bgBase: string;
  border: string;
  borderBottom: string;
}

/**
 * 10 curated theme color palettes (strict maximum: 10 colors),
 * each usable either as a single solid tone ('solid') or dual gradient ('gradient').
 */
export const APP_THEME_COLORS: ThemeColorPreset[] = [
  {
    id: 'blue',
    name: 'Biru Kura Flow-In',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    primaryRgb: '37, 99, 235',
    gradientPair: '#0284c7',
    gradientPairRgb: '2, 132, 199',
    softA: '#eff6ff',
    softB: '#dbeafe',
    bgBase: '#eef5ff',
    border: 'rgba(255, 255, 255, 0.85)',
    borderBottom: 'rgba(147, 197, 253, 0.55)',
  },
  {
    id: 'pink',
    name: 'Pink',
    primary: '#db2777',
    primaryHover: '#be185d',
    primaryRgb: '219, 39, 119',
    gradientPair: '#7c3aed',
    gradientPairRgb: '124, 58, 237',
    softA: '#fdf2f8',
    softB: '#fce7f3',
    bgBase: '#fdf2f8',
    border: 'rgba(244, 114, 182, 0.75)',
    borderBottom: 'rgba(219, 39, 119, 0.85)',
  },
  {
    id: 'emerald',
    name: 'Hijau Zamrud',
    primary: '#059669',
    primaryHover: '#047857',
    primaryRgb: '5, 150, 105',
    gradientPair: '#06b6d4',
    gradientPairRgb: '6, 182, 212',
    softA: '#ecfdf5',
    softB: '#d1fae5',
    bgBase: '#ecfdf5',
    border: 'rgba(110, 231, 183, 0.8)',
    borderBottom: 'rgba(16, 185, 129, 0.85)',
  },
  {
    id: 'indigo',
    name: 'Ungu Indigo',
    primary: '#4f46e5',
    primaryHover: '#4338ca',
    primaryRgb: '79, 70, 229',
    gradientPair: '#ec4899',
    gradientPairRgb: '236, 72, 153',
    softA: '#eef2ff',
    softB: '#e0e7ff',
    bgBase: '#eef2ff',
    border: 'rgba(165, 180, 252, 0.8)',
    borderBottom: 'rgba(99, 102, 241, 0.85)',
  },
  {
    id: 'orange',
    name: 'Oranye',
    primary: '#ea580c',
    primaryHover: '#c2410c',
    primaryRgb: '234, 88, 12',
    gradientPair: '#db2777',
    gradientPairRgb: '219, 39, 119',
    softA: '#fff7ed',
    softB: '#ffedd5',
    bgBase: '#fff7ed',
    border: 'rgba(253, 186, 116, 0.85)',
    borderBottom: 'rgba(234, 88, 12, 0.85)',
  },
  {
    id: 'teal',
    name: 'Toska',
    primary: '#0d9488',
    primaryHover: '#0f766e',
    primaryRgb: '13, 148, 136',
    gradientPair: '#2563eb',
    gradientPairRgb: '37, 99, 235',
    softA: '#f0fdfa',
    softB: '#ccfbf1',
    bgBase: '#f0fdfa',
    border: 'rgba(94, 234, 212, 0.82)',
    borderBottom: 'rgba(13, 148, 136, 0.85)',
  },
  {
    id: 'red',
    name: 'Merah Ruby',
    primary: '#dc2626',
    primaryHover: '#b91c1c',
    primaryRgb: '220, 38, 38',
    gradientPair: '#f59e0b',
    gradientPairRgb: '245, 158, 11',
    softA: '#fef2f2',
    softB: '#fee2e2',
    bgBase: '#fef2f2',
    border: 'rgba(252, 165, 165, 0.82)',
    borderBottom: 'rgba(220, 38, 38, 0.82)',
  },
  {
    id: 'amber',
    name: 'Emas Amber',
    primary: '#b45309',
    primaryHover: '#92400e',
    primaryRgb: '180, 83, 9',
    gradientPair: '#ea580c',
    gradientPairRgb: '234, 88, 12',
    softA: '#fffbeb',
    softB: '#fef3c7',
    bgBase: '#fffbeb',
    border: 'rgba(252, 211, 77, 0.85)',
    borderBottom: 'rgba(217, 119, 6, 0.85)',
  },
  {
    id: 'cyan',
    name: 'Biru Langit',
    primary: '#0284c7',
    primaryHover: '#0369a1',
    primaryRgb: '2, 132, 199',
    gradientPair: '#6366f1',
    gradientPairRgb: '99, 102, 241',
    softA: '#f0f9ff',
    softB: '#e0f2fe',
    bgBase: '#f0f9ff',
    border: 'rgba(125, 211, 252, 0.85)',
    borderBottom: 'rgba(2, 132, 199, 0.85)',
  },
  {
    id: 'slate',
    name: 'Abu Elegan',
    primary: '#334155',
    primaryHover: '#1e293b',
    primaryRgb: '51, 65, 85',
    gradientPair: '#2563eb',
    gradientPairRgb: '37, 99, 235',
    softA: '#f8fafc',
    softB: '#e2e8f0',
    bgBase: '#f1f5f9',
    border: 'rgba(148, 163, 184, 0.8)',
    borderBottom: 'rgba(71, 85, 105, 0.85)',
  },
];

export const DEFAULT_APP_THEME: AppThemeConfig = {
  colorId: 'blue',
  mode: 'gradient',
};

const THEME_STORAGE_KEY = 'ru_app_theme_v1';
const THEME_CHANGE_EVENT = 'ru:theme-change';

function getPairPreset(preset: ThemeColorPreset): ThemeColorPreset {
  // Find matching pair tint from the palette list for harmonious gradient cards
  switch (preset.id) {
    case 'blue':
      return APP_THEME_COLORS[1]; // pink
    case 'pink':
      return APP_THEME_COLORS[3]; // indigo
    case 'emerald':
      return APP_THEME_COLORS[8]; // cyan
    case 'indigo':
      return APP_THEME_COLORS[1]; // pink
    case 'orange':
      return APP_THEME_COLORS[1]; // pink
    case 'teal':
      return APP_THEME_COLORS[0]; // blue
    case 'red':
      return APP_THEME_COLORS[7]; // amber
    case 'amber':
      return APP_THEME_COLORS[4]; // orange
    case 'cyan':
      return APP_THEME_COLORS[3]; // indigo
    case 'slate':
      return APP_THEME_COLORS[0]; // blue
    default:
      return APP_THEME_COLORS[1];
  }
}

export function getThemePreset(colorId: ThemeColorId): ThemeColorPreset {
  return APP_THEME_COLORS.find((c) => c.id === colorId) || APP_THEME_COLORS[0];
}

export function loadAppTheme(): AppThemeConfig {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_THEME;
    const parsed = JSON.parse(raw) as Partial<AppThemeConfig>;
    const validColor = APP_THEME_COLORS.some((c) => c.id === parsed.colorId)
      ? (parsed.colorId as ThemeColorId)
      : 'blue';
    const validMode: ThemeStyleMode = parsed.mode === 'solid' ? 'solid' : 'gradient';
    return { colorId: validColor, mode: validMode };
  } catch {
    return DEFAULT_APP_THEME;
  }
}

export function saveAppTheme(config: AppThemeConfig): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent<AppThemeConfig>(THEME_CHANGE_EVENT, { detail: config }));
  } catch {
    // Ignore storage errors
  }
  applyAppTheme(config);
}

export function subscribeAppTheme(callback: (config: AppThemeConfig) => void): () => void {
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<AppThemeConfig>).detail;
    if (detail) callback(detail);
  };
  const storageHandler = (ev: StorageEvent) => {
    if (ev.key === THEME_STORAGE_KEY) {
      const next = loadAppTheme();
      applyAppTheme(next);
      callback(next);
    }
  };
  window.addEventListener(THEME_CHANGE_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

export function applyAppTheme(config: AppThemeConfig = loadAppTheme()): void {
  if (typeof document === 'undefined') return;
  const preset = getThemePreset(config.colorId);
  const pairPreset = getPairPreset(preset);
  const isSolid = config.mode === 'solid';
  const root = document.documentElement;

  const secondaryHex = isSolid ? preset.primaryHover : preset.gradientPair;
  const secondaryRgb = isSolid ? preset.primaryRgb : preset.gradientPairRgb;
  const softSecondaryA = isSolid ? preset.softA : pairPreset.softA;
  const softSecondaryB = isSolid ? preset.softB : pairPreset.softB;
  const borderSecondary = isSolid ? preset.border : pairPreset.border;
  const borderBottomSecondary = isSolid ? preset.borderBottom : pairPreset.borderBottom;

  root.dataset.themeColor = preset.id;
  root.dataset.themeMode = config.mode;
  root.dataset.themeCustom =
    preset.id === DEFAULT_APP_THEME.colorId && config.mode === DEFAULT_APP_THEME.mode
      ? '0'
      : '1';

  root.style.setProperty('--ru-p', preset.primary);
  root.style.setProperty('--ru-p-hover', preset.primaryHover);
  root.style.setProperty('--ru-p-rgb', preset.primaryRgb);
  root.style.setProperty('--ru-s', secondaryHex);
  root.style.setProperty('--ru-s-rgb', secondaryRgb);

  root.style.setProperty('--ru-bg-base', preset.bgBase);
  root.style.setProperty('--ru-soft-a', preset.softA);
  root.style.setProperty('--ru-soft-b', preset.softB);
  root.style.setProperty('--ru-soft-pair-a', softSecondaryA);
  root.style.setProperty('--ru-soft-pair-b', softSecondaryB);

  root.style.setProperty('--ru-border', preset.border);
  root.style.setProperty('--ru-border-bottom', preset.borderBottom);
  root.style.setProperty('--ru-border-pair', borderSecondary);
  root.style.setProperty('--ru-border-bottom-pair', borderBottomSecondary);
}
