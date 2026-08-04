import React, { useState } from 'react';
import { FileOutput, Copy, Download, Check, BarChart2, Layers, CheckCircle2, AlertTriangle } from 'lucide-react';
import { SheetData, ProcessingMatchResult } from './types';
import * as XLSX from 'xlsx';
import { Language, translations } from './translations';
import { Theme, themes } from './theme';

interface AuditOutputLogsCardProps {
  sheetData: SheetData;
  results: ProcessingMatchResult[];
  onClearResults: () => void;
  emptyCellsCount: number;
  lang: Language;
  currentTheme: Theme;
  isDarkMode?: boolean;
}

export const AuditOutputLogsCard: React.FC<AuditOutputLogsCardProps> = ({
  sheetData,
  results,
  onClearResults,
  emptyCellsCount,
  lang,
  currentTheme,
  isDarkMode = true,
}) => {
  const [copied, setCopied] = useState(false);

  const t = translations[lang];
  const activeTheme = themes[currentTheme];

  const cardStyle = isDarkMode ? activeTheme.cardBgDark : activeTheme.cardBgLight;
  const inputStyle = isDarkMode ? activeTheme.inputBgDark : activeTheme.inputBgLight;
  const badgeBg = isDarkMode ? activeTheme.badgeBgDark : activeTheme.badgeBgLight;

  const totalSheetRows = sheetData.rows ? sheetData.rows.length : 0;
  const totalProcessedItems = results.length;
  const totalMatchedUpdated = results.filter((r) => r.status === 'matched_and_updated').length;

  const generatePlainTextOutput = (): string => {
    let text = `====================================================\n`;
    text += `SHEET AUTO-FILL MATCH LOG\n`;
    text += `Timestamp: ${new Date().toLocaleString()}\n`;
    text += `Total Sheet Rows: ${totalSheetRows}\n`;
    text += `Processed Items: ${totalProcessedItems}\n`;
    text += `Matched & Updated: ${totalMatchedUpdated}\n`;
    text += `Remaining Empty Cells: ${emptyCellsCount}\n`;
    text += `====================================================\n\n`;

    if (results.length === 0) {
      text += `No log entries recorded.\n`;
    } else {
      results.forEach((res, idx) => {
        text += `[#${idx + 1}] Serial: ${res.matchedSerial || 'N/A'} | Status: ${res.status.toUpperCase()}\n`;
        text += `     Raw Line: "${res.rawInputLine}"\n`;
        text += `     Row Index: ${res.matchedRowIndex || 'N/A'} | Column: ${res.targetColumn || 'N/A'}\n`;
        text += `     Inserted Value: "${res.insertedValue || 'N/A'}"\n`;
        text += `----------------------------------------------------\n`;
      });
    }

    return text;
  };

  const handleCopyOutput = () => {
    const text = generatePlainTextOutput();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadExcel = () => {
    if (!sheetData.rows || sheetData.rows.length === 0) return;

    const headers = sheetData.headers || [];

    const exportData = sheetData.rows.map((row) => {
      const rowObj: Record<string, string> = {
        'Row #': String(row.rowIndex),
      };
      headers.forEach((h) => {
        rowObj[h] = row.cells[h] || '';
      });
      return rowObj;
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetData.sheetName || 'Sheet1');

    const fileName = `${(sheetData.sheetName || 'GoogleSheet').replace(/\s+/g, '_')}_Updated.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };

  return (
    <div className={`${cardStyle} rounded-2xl p-3.5 md:p-4 transition-all duration-300 space-y-3`}>
      {/* Header */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2.5 ${
        isDarkMode ? 'border-slate-800/80' : 'border-slate-200/80'
      }`}>
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg ${badgeBg} ${activeTheme.accentColor}`}>
            <FileOutput className="w-4 h-4" />
          </div>
          <h2 className={`text-xs md:text-sm font-bold ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>
            {t.card5Title}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyOutput}
            className={`px-3 py-1 text-xs font-semibold rounded-xl border flex items-center gap-1.5 transition-all cursor-pointer ${
              isDarkMode 
                ? 'bg-slate-800 hover:bg-slate-700/80 text-slate-200 border-slate-700' 
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 shadow-sm'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-500 font-bold">{t.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>{t.copyLog}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadExcel}
            className={`px-3.5 py-1 ${activeTheme.accentBg} ${activeTheme.accentHover} text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 transition-all cursor-pointer active:scale-98`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.downloadExcel}</span>
          </button>
        </div>
      </div>

      {/* Metrics Counter Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${inputStyle}`}>
          <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-500">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-mono font-medium">{t.totalRowsMetric}</span>
            <span className={`text-xs font-bold ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>{totalSheetRows}</span>
          </div>
        </div>

        <div className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${inputStyle}`}>
          <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-500">
            <BarChart2 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-mono font-medium">{t.processedMetric}</span>
            <span className={`text-xs font-bold ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>{totalProcessedItems}</span>
          </div>
        </div>

        <div className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${inputStyle}`}>
          <div className={`p-1.5 rounded-lg ${badgeBg} ${activeTheme.accentColor}`}>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-mono font-medium">{t.matchedMetric}</span>
            <span className={`text-xs font-bold ${activeTheme.accentColor}`}>{totalMatchedUpdated}</span>
          </div>
        </div>

        <div className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${inputStyle}`}>
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-mono font-medium">{t.emptyMetric}</span>
            <span className="text-xs font-bold text-amber-500">{emptyCellsCount}</span>
          </div>
        </div>
      </div>

      {/* Log Output Box */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className={`font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>{t.card5Title}:</span>
          {results.length > 0 && (
            <button
              type="button"
              onClick={onClearResults}
              className={`text-[11px] hover:underline transition-colors ${
                isDarkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.clearLogs}
            </button>
          )}
        </div>

        <div className={`border rounded-xl p-2.5 font-mono text-xs max-h-44 overflow-y-auto space-y-2 scrollbar-thin ${
          isDarkMode 
            ? 'bg-slate-950/90 border-slate-800/80 scrollbar-thumb-slate-800' 
            : 'bg-white/90 border-slate-200 scrollbar-thumb-slate-300'
        }`}>
          {results.length === 0 ? (
            <div className="py-4 text-center text-slate-500 italic text-[11px]">
              {t.noLogs}
            </div>
          ) : (
            results.map((item, i) => (
              <div
                key={item.id || i}
                className={`p-2 rounded-xl border text-[11px] leading-relaxed transition-colors ${
                  item.status === 'matched_and_updated'
                    ? isDarkMode ? 'bg-slate-900/90 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                    : item.status === 'serial_not_found'
                    ? 'bg-amber-500/10 border-amber-500/20 text-amber-500'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
                }`}
              >
                <div className={`flex items-center justify-between gap-2 border-b pb-1 mb-1 ${
                  isDarkMode ? 'border-slate-800/80' : 'border-slate-200/80'
                }`}>
                  <span className="font-bold flex items-center gap-1.5 text-[11px]">
                    {item.status === 'matched_and_updated' && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                    <span>#{i + 1} Serial: {item.matchedSerial || 'N/A'}</span>
                  </span>
                  <span className="text-[10px] text-slate-400">{item.timestamp}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[10px]">
                  <div>
                    <span className="text-slate-400 font-semibold">Row:</span> {item.matchedRowIndex ? `#${item.matchedRowIndex}` : 'N/A'}
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold">Col:</span> {item.targetColumn || 'N/A'}
                  </div>
                  <div className="col-span-1 sm:col-span-2 truncate">
                    <span className="text-slate-400 font-semibold">Val:</span> "{item.insertedValue}"
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

