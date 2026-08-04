import React, { useMemo, useState } from 'react';
import { Inbox, Play, Trash2, Undo2 } from 'lucide-react';
import { SheetData, ProcessingMatchResult } from './types';
import { Language, translations } from './translations';
import { Theme, themes } from './theme';

interface UnsortedRawDataInboxProps {
  sheetData: SheetData;
  serialColumn: string;
  startColumn: string;
  endColumn: string;
  onProcessBatch: (
    rawLines: string[],
    targetColName?: string
  ) => Promise<ProcessingMatchResult[]>;
  onUndoBatch?: () => void;
  canUndo?: boolean;
  isProcessing: boolean;
  lang: Language;
  currentTheme: Theme;
  isDarkMode?: boolean;
}

export const UnsortedRawDataInbox: React.FC<UnsortedRawDataInboxProps> = ({
  sheetData,
  serialColumn,
  startColumn,
  endColumn,
  onProcessBatch,
  onUndoBatch,
  canUndo = false,
  isProcessing,
  lang,
  currentTheme,
  isDarkMode = true,
}) => {
  const [rawText, setRawText] = useState('');
  const [selectedTargetCol, setSelectedTargetCol] = useState<string>('auto');
  const [isDragging, setIsDragging] = useState(false);

  const t = translations[lang];
  const activeTheme = themes[currentTheme];
  const cardStyle = isDarkMode ? activeTheme.cardBgDark : activeTheme.cardBgLight;
  const inputStyle = isDarkMode ? activeTheme.inputBgDark : activeTheme.inputBgLight;
  const borderColor = isDarkMode ? 'border-slate-600' : 'border-slate-300';
  const headBg = isDarkMode ? 'bg-slate-800' : 'bg-slate-100';

  const headers = sheetData.headers || [];
  const startIdx = headers.indexOf(startColumn);
  const endIdx = headers.indexOf(endColumn);
  const minIdx = Math.min(
    startIdx >= 0 ? startIdx : 0,
    endIdx >= 0 ? endIdx : headers.length - 1
  );
  const maxIdx = Math.max(
    startIdx >= 0 ? startIdx : 0,
    endIdx >= 0 ? endIdx : headers.length - 1
  );
  const rangeHeaders =
    headers.length > 0 ? headers.slice(minIdx, maxIdx + 1) : [];

  const rawLines = rawText
    .split('\n')
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l.length > 0);

  const grid: string[][] = useMemo(() => {
    return rawLines.map((line) => {
      if (line.includes('\t')) return line.split('\t').map((c) => c.trim());
      if (line.includes('|')) return line.split('|').map((c) => c.trim());
      return [line.trim()];
    });
  }, [rawLines]);

  const maxCols = Math.max(
    1,
    ...grid.map((r) => r.length),
    rangeHeaders.length || 0
  );

  const colLabels = Array.from({ length: maxCols }).map((_, i) => {
    if (rangeHeaders[i]) return rangeHeaders[i];
    if (i === 0) return serialColumn || 'Serial';
    return `Col ${i + 1}`;
  });

  const gridToText = (g: string[][]) =>
    g.map((row) => row.join('\t')).join('\n');

  const updateCell = (ri: number, ci: number, val: string) => {
    const next = grid.map((row) => [...row]);
    while (next.length <= ri) next.push([]);
    while (next[ri].length <= ci) next[ri].push('');
    next[ri][ci] = val;
    // pad rows to maxCols for stable tabs
    const width = Math.max(maxCols, ci + 1);
    const normalized = next.map((row) => {
      const r = [...row];
      while (r.length < width) r.push('');
      return r;
    });
    setRawText(gridToText(normalized));
  };

  const handleRunProcess = async () => {
    if (rawLines.length === 0) return;
    await onProcessBatch(
      rawLines,
      selectedTargetCol === 'auto' ? undefined : selectedTargetCol
    );
  };

  return (
    <div className={`${cardStyle} rounded-2xl p-3.5 md:p-4 space-y-3`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div
            className={`p-1.5 rounded-lg ${
              isDarkMode ? activeTheme.badgeBgDark : activeTheme.badgeBgLight
            } ${activeTheme.accentColor}`}
          >
            <Inbox className="w-4 h-4" />
          </div>
          <h2
            className={`text-xs md:text-sm font-bold ${
              isDarkMode ? 'text-slate-100' : 'text-slate-900'
            }`}
          >
            {t.card4Title}
          </h2>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
              isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {rawLines.length}
          </span>
        </div>

        <select
          value={selectedTargetCol}
          onChange={(e) => setSelectedTargetCol(e.target.value)}
          className={`text-[11px] rounded-lg px-2 py-1 ${inputStyle} focus:outline-none max-w-[180px]`}
        >
          <option value="auto">Auto</option>
          {rangeHeaders.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
      </div>

      <textarea
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) {
            const reader = new FileReader();
            reader.onload = (ev) => {
              if (ev.target?.result) setRawText(String(ev.target.result));
            };
            reader.readAsText(f);
          }
        }}
        rows={4}
        placeholder={'Paste from Sheet (Tab = columns)'}
        className={`w-full ${inputStyle} rounded-xl p-3 text-xs font-mono focus:outline-none resize-y ${
          isDragging ? 'ring-2 ring-emerald-500/40' : ''
        }`}
      />

      {/* Editable scrollable grid */}
      {grid.length > 0 && (
        <div
          className={`overflow-auto max-h-52 rounded-xl border-2 ${borderColor}`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <table className="border-collapse text-[11px] w-max min-w-full">
            <thead className={`sticky top-0 z-10 ${headBg}`}>
              <tr>
                <th className={`border ${borderColor} px-2 py-1 text-center sticky left-0 z-20 ${headBg}`}>
                  #
                </th>
                {colLabels.map((label, i) => (
                  <th
                    key={i}
                    className={`border ${borderColor} px-2 py-1 text-center whitespace-nowrap min-w-[88px]`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.map((row, ri) => (
                <tr key={ri}>
                  <td
                    className={`border ${borderColor} px-2 py-0.5 text-center text-slate-400 sticky left-0 ${
                      isDarkMode ? 'bg-slate-900' : 'bg-white'
                    }`}
                  >
                    {ri + 1}
                  </td>
                  {Array.from({ length: maxCols }).map((_, ci) => (
                    <td key={ci} className={`border ${borderColor} p-0`}>
                      <input
                        value={row[ci] ?? ''}
                        onChange={(e) => updateCell(ri, ci, e.target.value)}
                        className={`w-full min-w-[88px] px-1.5 py-1 text-center text-[11px] bg-transparent focus:outline-none focus:ring-1 focus:ring-emerald-500/50 ${
                          isDarkMode ? 'text-slate-100' : 'text-slate-900'
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-2 items-center">
        <button
          type="button"
          onClick={() => setRawText('')}
          disabled={!rawText}
          className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-600/80 text-slate-300 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear
        </button>

        <div className="flex gap-2 items-center">
          {onUndoBatch && (
            <button
              type="button"
              onClick={onUndoBatch}
              disabled={!canUndo}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg ${
                canUndo
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-400 hover:to-orange-400 shadow-amber-900/30'
                  : 'bg-slate-800/50 text-slate-500 border border-slate-700 cursor-not-allowed shadow-none'
              }`}
            >
              <Undo2 className="w-4 h-4" />
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={handleRunProcess}
            disabled={isProcessing || rawLines.length === 0}
            className={`px-6 py-2.5 ${activeTheme.accentBg} ${activeTheme.accentHover} disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-2 cursor-pointer shadow-lg`}
          >
            <Play className={`w-4 h-4 fill-current ${isProcessing ? 'animate-spin' : ''}`} />
            {isProcessing ? 'Working…' : t.processBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
