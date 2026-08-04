import React, { useState, useEffect } from 'react';
import { Link2, CheckCircle2, AlertCircle, Copy, Check, Trash2 } from 'lucide-react';
import { ConnectionConfig } from './types';
import { Language, translations } from './translations';
import { Theme, themes } from './theme';

interface SheetConnectionCardProps {
  config: ConnectionConfig;
  onConnect: (url: string) => Promise<void>;
  onClear?: () => void;
  isConnecting: boolean;
  lang: Language;
  currentTheme: Theme;
  isDarkMode?: boolean;
}

export const SheetConnectionCard: React.FC<SheetConnectionCardProps> = ({
  config,
  onConnect,
  onClear,
  isConnecting,
  lang,
  currentTheme,
  isDarkMode = true,
}) => {
  const [urlInput, setUrlInput] = useState(config.webAppUrl || '');
  const [copied, setCopied] = useState(false);

  // Sync URL box when parent clears or restores connection
  useEffect(() => {
    setUrlInput(config.webAppUrl || '');
  }, [config.webAppUrl]);

  const t = translations[lang];
  const activeTheme = themes[currentTheme];
  const cardStyle = isDarkMode ? activeTheme.cardBgDark : activeTheme.cardBgLight;
  const inputStyle = isDarkMode ? activeTheme.inputBgDark : activeTheme.inputBgLight;
  const badgeBg = isDarkMode ? activeTheme.badgeBgDark : activeTheme.badgeBgLight;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (urlInput.trim()) onConnect(urlInput.trim());
  };

  const handleClearClick = () => {
    if (!onClear) return;
    const msg =
      lang === 'bn'
        ? 'কানেকশন ও সব ডাটা মুছে যাবে। নিশ্চিত?'
        : 'Clear connection and all data?';
    if (window.confirm(msg)) {
      onClear();
      setUrlInput('');
    }
  };

  return (
    <div className={`${cardStyle} rounded-2xl p-3.5 md:p-4 transition-all duration-300 space-y-3`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg ${badgeBg} ${activeTheme.accentColor}`}>
            <Link2 className="w-4 h-4" />
          </div>
          <h2
            className={`text-xs md:text-sm font-bold tracking-wide ${
              isDarkMode ? 'text-slate-100' : 'text-slate-900'
            }`}
          >
            {t.card1Title}
          </h2>
        </div>

        {config.isConnected ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {t.sheetConnected}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[11px] font-semibold max-w-[220px] truncate">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{config.statusText || t.sheetDisconnected}</span>
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={t.urlPlaceholder}
            className={`w-full pl-3 pr-16 py-2.5 ${inputStyle} rounded-xl text-xs font-mono focus:outline-none ${activeTheme.ringColor} transition-all shadow-inner select-text`}
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {urlInput && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(urlInput);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="p-1 text-slate-400 hover:text-slate-200 transition-colors"
                title="Copy"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            {onClear && (config.isConnected || urlInput) && (
              <button
                type="button"
                onClick={handleClearClick}
                className="p-1 rounded-md text-rose-400 hover:bg-rose-500/15 transition-colors"
                title={lang === 'bn' ? 'ক্লিয়ার / ডিসকানেক্ট' : 'Clear / Disconnect'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={isConnecting || !urlInput.trim()}
          className={`px-5 py-2.5 ${activeTheme.accentBg} ${activeTheme.accentHover} disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-lg transition-all cursor-pointer whitespace-nowrap`}
        >
          {isConnecting ? t.connecting : t.connectBtn}
        </button>
      </form>
    </div>
  );
};
