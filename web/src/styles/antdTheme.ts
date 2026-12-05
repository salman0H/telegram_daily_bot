import { theme as antdTheme, ThemeConfig } from 'antd';

export function buildAntdTheme(mode: 'light' | 'dark'): ThemeConfig {
  const isDark = mode === 'dark';

  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      fontFamily: "'Vazirmatn', system-ui, -apple-system, sans-serif",
      borderRadius: 6,
      borderRadiusSM: 4,
      borderRadiusLG: 8,
      colorPrimary: isDark ? '#B7D894' : '#36415A',
      colorBgBase: isDark ? '#202734' : '#F7FAF3',
      colorBgContainer: isDark ? '#273042' : '#FFFFFF',
      colorBgElevated: isDark ? '#2F3A4F' : '#FFFFFF',
      colorBorder: isDark ? '#36415A' : '#D5E2C8',
      colorBorderSecondary: isDark ? '#36415A' : '#E3EDD8',
      colorText: isDark ? '#E0F8C7' : '#202734',
      colorTextSecondary: isDark ? '#C6E2A8' : '#36415A',
      colorTextTertiary: isDark ? '#98ACC7' : '#58647D',
      colorLink: isDark ? '#B7D894' : '#36415A',
      colorLinkHover: isDark ? '#E0F8C7' : '#202734',
      colorSuccess: isDark ? '#B7D894' : '#2D6A3E',
      colorWarning: isDark ? '#E9C46A' : '#9A5B13',
      boxShadowSecondary: isDark
        ? '0 6px 20px rgba(10, 14, 20, 0.45)'
        : '0 6px 18px rgba(32, 39, 52, 0.10)',
    },
    components: {
      Card: {
        headerFontSize: 13,
        paddingLG: 14,
      },
      Popover: {
        titleMinWidth: 220,
      },
      Tooltip: {
        colorBgSpotlight: isDark ? '#36415A' : '#202734',
        colorTextLightSolid: '#E0F8C7',
      },
      Tag: {
        borderRadiusSM: 4,
      },
      Button: {
        primaryColor: isDark ? '#202734' : '#F7FAF3',
      },
    },
  };
}
