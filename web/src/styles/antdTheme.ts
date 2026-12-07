import { theme as antdTheme, ThemeConfig } from 'antd';
import { PALETTES, PaletteId } from './themes';

export function buildAntdTheme(mode: 'light' | 'dark', paletteId: PaletteId = 'space'): ThemeConfig {
  const isDark = mode === 'dark';
  const pal = PALETTES[paletteId] || PALETTES.space;
  const t = isDark ? pal.dark : pal.light;

  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      fontFamily: "'Vazirmatn', system-ui, -apple-system, sans-serif",
      borderRadius: 12,
      borderRadiusSM: 8,
      borderRadiusLG: 16,
      colorPrimary: t.primary,
      colorBgBase: t.bgBase,
      colorBgContainer: t.bgContainer,
      colorBgElevated: t.bgElevated,
      colorBorder: t.border,
      colorBorderSecondary: t.border,
      colorText: t.text,
      colorTextSecondary: t.textSecondary,
      colorTextTertiary: t.textMuted,
      colorLink: t.primary,
      colorLinkHover: t.text,
      boxShadowSecondary: isDark
        ? '0 10px 30px rgba(0, 0, 0, 0.45)'
        : '0 8px 24px rgba(15, 23, 42, 0.10)',
    },
    components: {
      Card: {
        headerFontSize: 13,
        paddingLG: 16,
      },
      Popover: {
        titleMinWidth: 220,
      },
      Tooltip: {
        colorBgSpotlight: t.bgElevated,
        colorTextLightSolid: t.text,
      },
      Button: {
        primaryColor: t.onAccent,
      },
    },
  };
}
