// Re-exports everything from LangContext so imports from ThemeContext still work.
export {
  darkColors, getColors, LANGUAGES, lightColors, ThemeLanguageProvider, useLang, useTheme, useThemeLanguage
} from "./LangContext";

export type { Colors, Language, ThemeMode, TranslationKeys } from "./LangContext";

