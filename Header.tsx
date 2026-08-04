import React, { useState, useRef, useEffect } from 'react';
import { FileSpreadsheet, Languages, Palette, Check, Sun, Moon } from 'lucide-react';
import { ConnectionConfig } from './types';
import { Language, translations } from './translations';
import { Theme, themes } from './theme';

interface HeaderProps {
  config: ConnectionConfig;
  onScanSheet?: () => void;
  isScanning?: boolean;
  lang: Language;
  onToggleLang: () => void;
  currentTheme: Theme;
  onSelectTheme: (theme: Theme) => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  onToggleLang,
  currentTheme,
  onSelectTheme,
  isDarkMode,
  onToggleDarkMode,
}) => {
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  const t = translations[lang];
  const activeTheme = themes[currentTheme];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(event.target as Node)) {
        setIsThemeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-xl transition-all ${
        isDarkMode
          ? 'bg-slate-950/70 border-slate-800/80 text-slate-100'
          : 'bg-white/70 border-slate-200/80 text-slate-900 shadow-sm'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3.5 md:px-6 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`p-1.5 rounded-lg transition-colors ${
              isDarkMode ? activeTheme.badgeBgDark : activeTheme.badgeBgLight
            } ${activeTheme.accentColor}`}
          >
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <h1 className="text-sm md:text-base font-bold tracking-tight">{t.appTitle}</h1>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleDarkMode}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer flex items-center gap-1 text-xs font-semibold ${
              isDarkMode
                ? 'bg-slate-800 hover:bg-slate-700/80 border-slate-700 text-amber-300'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 shadow-sm'
            }`}
            title={isDarkMode ? t.lightMode : t.darkMode}
          >
            {isDarkMode ? (
              <Sun className="w-3.5 h-3.5 fill-amber-300/30 text-amber-300" />
            ) : (
              <Moon className="w-3.5 h-3.5 fill-indigo-600/30 text-indigo-600" />
            )}
          </button>

          <div className="relative" ref={themeMenuRef}>
            <button
              onClick={() => setIsThemeOpen(!isThemeOpen)}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                isDarkMode
                  ? 'bg-slate-800 hover:bg-slate-700/80 border-slate-700 text-slate-200'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 shadow-sm'
              }`}
            >
              <Palette className={`w-3.5 h-3.5 ${activeTheme.accentColor}`} />
            </button>

            {isThemeOpen && (
              <div
                className={`absolute right-0 mt-1.5 w-44 rounded-xl border shadow-2xl py-1 z-50 backdrop-blur-xl ${
                  isDarkMode
                    ? 'bg-slate-900/95 border-slate-800 text-slate-200'
                    : 'bg-white/95 border-slate-200 text-slate-800'
                }`}
              >
                {Object.values(themes).map((thm) => (
                  <button
                    key={thm.id}
                    onClick={() => {
                      onSelectTheme(thm.id);
                      setIsThemeOpen(false);
                    }}
                    className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between transition-colors ${
                      currentTheme === thm.id
                        ? `${isDarkMode ? thm.badgeBgDark : thm.badgeBgLight} ${thm.accentColor} font-bold`
                        : isDarkMode
                        ? 'hover:bg-slate-800 text-slate-300'
                        : 'hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${thm.accentBg}`}></span>
                      {lang === 'bn' ? thm.bnName : thm.name}
                    </span>
                    {currentTheme === thm.id && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={onToggleLang}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
              isDarkMode
                ? 'bg-slate-800 hover:bg-slate-700/80 border-slate-700 text-slate-200'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800 shadow-sm'
            }`}
          >
            <Languages className={`w-3.5 h-3.5 ${activeTheme.accentColor}`} />
            <span className="font-mono text-[11px]">{t.langName}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
