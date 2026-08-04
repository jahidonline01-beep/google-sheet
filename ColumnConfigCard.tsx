import React from 'react';
import { Sliders, Columns } from 'lucide-react';
import { SheetData } from './types';
import { Language, translations } from './translations';
import { Theme, themes } from './theme';

interface ColumnConfigCardProps {
  sheetData: SheetData;
  serialColumn: string;
  onSerialColumnChange: (col: string) => void;
  startColumn: string;
  onStartColumnChange: (col: string) => void;
  endColumn: string;
  onEndColumnChange: (col: string) => void;
  emptyCellsInRangeCount: number;
  lang: Language;
  currentTheme: Theme;
  isDarkMode?: boolean;
}

export const ColumnConfigCard: React.FC<ColumnConfigCardProps> = ({
  sheetData,
  serialColumn,
  onSerialColumnChange,
  startColumn,
  onStartColumnChange,
  endColumn,
  onEndColumnChange,
  emptyCellsInRangeCount,
  lang,
  currentTheme,
  isDarkMode = true,
}) => {
  const headers = sheetData.headers || [];
  const t = translations[lang];
  const activeTheme = themes[currentTheme];

  const cardStyle = isDarkMode ? activeTheme.cardBgDark : activeTheme.cardBgLight;
  const inputStyle = isDarkMode ? activeTheme.inputBgDark : activeTheme.inputBgLight;
  const badgeBg = isDarkMode ? activeTheme.badgeBgDark : activeTheme.badgeBgLight;

  return (
    <div className={`${cardStyle} rounded-2xl p-3.5 md:p-4 transition-all duration-300`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg ${badgeBg} ${activeTheme.accentColor}`}>
            <Sliders className="w-4 h-4" />
          </div>
          <h2 className={`text-xs md:text-sm font-bold ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>
            {t.card2Title}
          </h2>
        </div>

        <div className={`px-2.5 py-0.5 ${badgeBg} border ${activeTheme.accentBorder} ${activeTheme.accentColor} text-xs rounded-full font-semibold flex items-center gap-1.5 font-mono shadow-sm`}>
          <Columns className="w-3.5 h-3.5" />
          <span>{emptyCellsInRangeCount} {t.emptyCellsCount}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* Serial Column Selector */}
        <div>
          <label className={`block text-[11px] font-semibold mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            {t.serialCol}
          </label>
          <select
            value={serialColumn}
            onChange={(e) => onSerialColumnChange(e.target.value)}
            className={`w-full ${inputStyle} text-xs rounded-xl px-3 py-2 focus:outline-none ${activeTheme.ringColor} font-semibold transition-all`}
          >
            {headers.length === 0 && <option value="">—</option>}
            {headers.map((h, i) => (
              <option key={i} value={h} className={isDarkMode ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'}>
                {i + 1}. {h}
              </option>
            ))}
          </select>
        </div>

        {/* Start Column Selector */}
        <div>
          <label className={`block text-[11px] font-semibold mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            {t.startCol}
          </label>
          <select
            value={startColumn}
            onChange={(e) => onStartColumnChange(e.target.value)}
            className={`w-full ${inputStyle} text-xs rounded-xl px-3 py-2 focus:outline-none ${activeTheme.ringColor} font-semibold transition-all`}
          >
            {headers.map((h, i) => (
              <option key={i} value={h} className={isDarkMode ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'}>
                {i + 1}. {h}
              </option>
            ))}
          </select>
        </div>

        {/* End Column Selector */}
        <div>
          <label className={`block text-[11px] font-semibold mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            {t.endCol}
          </label>
          <select
            value={endColumn}
            onChange={(e) => onEndColumnChange(e.target.value)}
            className={`w-full ${inputStyle} text-xs rounded-xl px-3 py-2 focus:outline-none ${activeTheme.ringColor} font-semibold transition-all`}
          >
            {headers.map((h, i) => (
              <option key={i} value={h} className={isDarkMode ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'}>
                {i + 1}. {h}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};

