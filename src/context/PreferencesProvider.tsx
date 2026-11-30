import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { translate, type Locale, type ThemeMode } from '../lib/i18n';
import { PreferencesContext } from './preferencesContext';

const THEME_STORAGE_KEY = 'entrevistai_theme';
const LOCALE_STORAGE_KEY = 'entrevistai_locale';

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage read error
  }
  return 'dark';
}

function readInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'pt';
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'pt') return saved;
  } catch {
    // ignore storage read error
  }
  return 'pt';
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    root.lang = locale === 'en' ? 'en' : 'pt-BR';
  }, [locale, theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage write error
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [setTheme, theme]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore storage write error
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'pt' ? 'en' : 'pt');
  }, [locale, setLocale]);

  const t = useCallback(
    (ptText: string, enText?: string) => translate(locale, ptText, enText),
    [locale],
  );

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        locale,
        setTheme,
        toggleTheme,
        setLocale,
        toggleLocale,
        t,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}
