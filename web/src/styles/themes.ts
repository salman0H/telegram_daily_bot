export type PaletteId = 'space' | 'sage' | 'coffee' | 'royal' | 'crimson';

export interface PaletteSpec {
  id: PaletteId;
  nameFa: string;
  nameEn: string;
  swatches: [string, string, string, string];
  dark: {
    primary: string;
    bgBase: string;
    bgContainer: string;
    bgElevated: string;
    border: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    onAccent: string;
  };
  light: {
    primary: string;
    bgBase: string;
    bgContainer: string;
    bgElevated: string;
    border: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    onAccent: string;
  };
}

export const PALETTES: Record<PaletteId, PaletteSpec> = {
  space: {
    id: 'space',
    nameFa: 'فضایی رترو',
    nameEn: 'Space Retro',
    swatches: ['#202734', '#36415A', '#B7D894', '#E0F8C7'],
    dark: {
      primary: '#B7D894',
      bgBase: '#191F2A',
      bgContainer: '#222A39',
      bgElevated: '#2C364A',
      border: '#36415A',
      text: '#EBF8DF',
      textSecondary: '#C8DFB1',
      textMuted: '#94A6C2',
      onAccent: '#191F2A',
    },
    light: {
      primary: '#36415A',
      bgBase: '#F5F8F1',
      bgContainer: '#FFFFFF',
      bgElevated: '#EDF4E4',
      border: '#D5E2C8',
      text: '#202734',
      textSecondary: '#36415A',
      textMuted: '#5B6780',
      onAccent: '#202734',
    },
  },
  sage: {
    id: 'sage',
    nameFa: 'سبز وینتیج',
    nameEn: 'Sage Vintage',
    swatches: ['#15370D', '#728E6D', '#E5CD82', '#FFF2B4'],
    dark: {
      primary: '#E5CD82',
      bgBase: '#11290B',
      bgContainer: '#1A3B12',
      bgElevated: '#244C1B',
      border: '#3B6334',
      text: '#FFF7D6',
      textSecondary: '#E6DFBA',
      textMuted: '#A8BF9F',
      onAccent: '#15370D',
    },
    light: {
      primary: '#15370D',
      bgBase: '#FAF8EE',
      bgContainer: '#FFFFFF',
      bgElevated: '#F4EED7',
      border: '#DDD5B6',
      text: '#15370D',
      textSecondary: '#3E5A38',
      textMuted: '#657C61',
      onAccent: '#15370D',
    },
  },
  coffee: {
    id: 'coffee',
    nameFa: 'قهوه گرم',
    nameEn: 'Warm Coffee',
    swatches: ['#09251C', '#A55704', '#F3D2AF', '#F8EADC'],
    dark: {
      primary: '#F3D2AF',
      bgBase: '#081D16',
      bgContainer: '#102D24',
      bgElevated: '#193C31',
      border: '#2B5346',
      text: '#F8EADC',
      textSecondary: '#E7CBB0',
      textMuted: '#9FB8AE',
      onAccent: '#09251C',
    },
    light: {
      primary: '#A55704',
      bgBase: '#FAF3EC',
      bgContainer: '#FFFFFF',
      bgElevated: '#F4E5D5',
      border: '#E5CEB6',
      text: '#09251C',
      textSecondary: '#4B3A2C',
      textMuted: '#786250',
      onAccent: '#FFFFFF',
    },
  },
  royal: {
    id: 'royal',
    nameFa: 'سرمه‌ای سلطنتی',
    nameEn: 'Royal Navy',
    swatches: ['#010736', '#0D1C42', '#22396F', '#FCF1D0'],
    dark: {
      primary: '#FCF1D0',
      bgBase: '#050B2E',
      bgContainer: '#0D1C42',
      bgElevated: '#162959',
      border: '#263E7A',
      text: '#FCF1D0',
      textSecondary: '#DCD3B8',
      textMuted: '#92A4CE',
      onAccent: '#010736',
    },
    light: {
      primary: '#22396F',
      bgBase: '#F7F5EE',
      bgContainer: '#FFFFFF',
      bgElevated: '#EFEBD9',
      border: '#D6D0BC',
      text: '#0D1C42',
      textSecondary: '#22396F',
      textMuted: '#5C6A8F',
      onAccent: '#FFFFFF',
    },
  },
  crimson: {
    id: 'crimson',
    nameFa: 'زرشکی کلاسیک',
    nameEn: 'Crimson Classic',
    swatches: ['#6D0808', '#2D0000', '#757D6F', '#EEEAD7'],
    dark: {
      primary: '#EEEAD7',
      bgBase: '#210303',
      bgContainer: '#330808',
      bgElevated: '#471010',
      border: '#662020',
      text: '#F5F2E4',
      textSecondary: '#DDD6BF',
      textMuted: '#B8A69E',
      onAccent: '#2D0000',
    },
    light: {
      primary: '#6D0808',
      bgBase: '#F7F5EC',
      bgContainer: '#FFFFFF',
      bgElevated: '#EEEAD7',
      border: '#DCD6C0',
      text: '#2D0000',
      textSecondary: '#5A2C2C',
      textMuted: '#757D6F',
      onAccent: '#FFFFFF',
    },
  },
};

export const PALETTE_LIST: PaletteSpec[] = [
  PALETTES.space,
  PALETTES.sage,
  PALETTES.coffee,
  PALETTES.royal,
  PALETTES.crimson,
];

const PALETTE_STORAGE_KEY = 'morning_palette_v1';

export function loadSavedPalette(): PaletteId {
  try {
    const val = localStorage.getItem(PALETTE_STORAGE_KEY) as PaletteId | null;
    if (val && val in PALETTES) return val;
  } catch {
    // ignore
  }
  return 'space';
}

export function applyPaletteToDocument(paletteId: PaletteId, mode: 'light' | 'dark'): void {
  document.documentElement.setAttribute('data-palette', paletteId);
  document.documentElement.setAttribute('data-theme', mode);
  try {
    const bg = PALETTES[paletteId]?.[mode]?.bgBase;
    if (bg) {
      let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
      }
      meta.content = bg;
    }
    localStorage.setItem(PALETTE_STORAGE_KEY, paletteId);
  } catch {
    // ignore
  }
}
