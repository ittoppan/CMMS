// Central theme tokens for frontend-v2.
// Used by ConfigProvider in src/app/layout.tsx.

export const thaiFontFamily =
  '"Sarabun", "Noto Sans Thai", "Leelawadee UI", "Tahoma", sans-serif';

export const themeTokens = {
  colorPrimary: "#1677ff",
  colorSuccess: "#52c41a",
  colorWarning: "#faad14",
  colorError: "#ff4d4f",
  colorInfo: "#1677ff",
  borderRadius: 8,
  borderRadiusLG: 12,
  borderRadiusSM: 6,
  fontFamily: thaiFontFamily,
  fontSize: 16,
  fontSizeSM: 14,
  fontSizeLG: 18,
  controlHeight: 40,
} as const;

export const antdTheme = {
  token: themeTokens,
  components: {
    Button: {
      controlHeight: 40,
      borderRadius: 8,
    },
    Table: {
      borderRadius: 8,
    },
    Input: {
      controlHeight: 40,
    },
  },
} as const;