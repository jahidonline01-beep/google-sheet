import React, { useState } from 'react';
import { Table, RefreshCw, Search } from 'lucide-react';
import { SheetData, SheetRow } from './types';
import { Language, translations } from './translations';
import { Theme, themes } from './theme';

interface SheetScannerTableViewProps {
  sheetData: SheetData;
  isScanning: boolean;
  onScanSheet?: () => void;
  activeStartCol: string;
  activeEndCol: string;
  onCellQuickUpdate: (
    serialNo: string,
    columnName: string,
    newValue: string,
    rowIndex?: number
  ) => Promise<boolean>;
  lang: Language;
  currentTheme: Theme;
  isDarkMode?: boolean;
}

export const SheetScannerTableView: React.FC<SheetScannerTableViewProps> = ({
  sheetData,
  isScanning,
  onScanSheet,
  activeStartCol,
  activeEndCol,
  onCellQuickUpdate,
  lang,
  currentTheme,
  isDarkMode = true,
}) => {
  const [filter, setFilter] = useState<'all' | 'empty_only' | 'filled_only'>('all');
  const [search, setSearch] = useState('');
  const [editingCell, setEditingCell] = useState<{
    serialNo: string;
    columnName: string;
    currentValue: string;
    rowIndex: number;
  } | null>(null);
  const [editInput, setEditInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const t = translations[lang];
  const activeTheme = themes[currentTheme];
  const cardStyle = isDarkMode ? activeTheme.cardBgDark : activeTheme.cardBgLight;
  const inputStyle = isDarkMode ? activeTheme.inputBgDark : activeTheme.inputBgLight;

  const headers = sheetData.headers || [];
  const rows = sheetData.rows || [];

  // Only columns from Start Range → End Range
  const startIdx = headers.indexOf(activeStartCol);
  const endIdx = headers.indexOf(activeEndCol);
  const minIdx = Math.min(
    startIdx >= 0 ? startIdx : 0,
    endIdx >= 0 ? endIdx : headers.length - 1
  );
  const maxIdx = Math.max(
    startIdx >= 0 ? startIdx : 0,
    endIdx >= 0 ? endIdx : headers.length - 1
  );
  const visibleHeaders =
    headers.length > 0 ? headers.slice(minIdx, maxIdx + 1) : [];

  const filteredRows = rows.filter((row) => {
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      const matchSerial = String(row.serialNo || '')
        .toLowerCase()
        .includes(q);
      const matchCell = Object.values(row.cells).some((v) =>
        String(v || '')
          .toLowerCase()
          .includes(q)
      );
      if (!matchSerial && !matchCell) return false;
    }
    const emptyInRange = visibleHeaders.filter((col) => {
      const val = row.cells[col];
      return val === undefined || val === null || String(val).trim() === '';
    });
    if (filter === 'empty_only') return emptyInRange.length > 0;
    if (filter === 'filled_only') return emptyInRange.length === 0;
    return true;
  });

  const handleOpenEdit = (row: SheetRow, colName: string) => {
    setEditingCell({
      serialNo: row.serialNo,
      columnName: colName,
      currentValue: row.cells[colName] || '',
      rowIndex: row.rowIndex,
    });
    setEditInput(row.cells[colName] || '');
  };

  const handleSaveInline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;
    setIsSubmitting(true);
    await onCellQuickUpdate(
      editingCell.serialNo,
      editingCell.columnName,
      editInput,
      editingCell.rowIndex
    );
    setIsSubmitting(false);
    setEditingCell(null);
  };

  const borderColor = isDarkMode ? 'border-slate-600' : 'border-slate-300';
  const headBg = isDarkMode ? 'bg-slate-800' : 'bg-slate-100';
  const cellHover = isDarkMode ? 'hover:bg-slate-800/80' : 'hover:bg-slate-50';

  return (
    <div className={`${cardStyle} rounded-2xl p-3.5 md:p-4 space-y-3 transition-all`}>
      {/* Header: title + FULL sheet name only once */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`p-1.5 rounded-lg shrink-0 ${
              isDarkMode ? activeTheme.badgeBgDark : activeTheme.badgeBgLight
            } ${activeTheme.accentColor}`}
          >
            <Table className="w-4 h-4" />
          </div>
          <h2
            className={`text-xs md:text-sm font-bold ${
              isDarkMode ? 'text-slate-100' : 'text-slate-900'
            }`}
          >
            {t.card3Title}
          </h2>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
              isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {filteredRows.length}/{rows.length}
          </span>
        </div>
      </div>

      {/* Filters + search + scan */}
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex items-center gap-1.5">
          {(
            [
              ['all', lang === 'bn' ? 'সব' : 'All'],
              ['empty_only', lang === 'bn' ? 'ফাঁকা' : 'Empty'],
              ['filled_only', lang === 'bn' ? 'ভরা' : 'Filled'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                filter === key
                  ? `${activeTheme.accentBg} text-white border-transparent`
                  : isDarkMode
                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                  : 'bg-white border-slate-300 text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 justify-end min-w-[200px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'bn' ? 'খুঁজুন…' : 'Search…'}
              className={`w-full pl-8 pr-2 py-1.5 text-xs rounded-lg ${inputStyle} focus:outline-none`}
            />
          </div>
          {onScanSheet && (
            <button
              type="button"
              onClick={onScanSheet}
              disabled={isScanning}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold text-white flex items-center gap-1.5 ${activeTheme.accentBg} ${activeTheme.accentHover} disabled:opacity-50 cursor-pointer`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              {isScanning ? t.scanning : t.scanSheet}
            </button>
          )}
        </div>
      </div>

      {/* Compact grid table — only Start→End columns */}
      <div className={`overflow-auto max-h-[min(55vh,480px)] rounded-xl border-2 ${borderColor}`}>
        <table className="border-collapse text-[11px] w-max min-w-full">
          <thead className={`sticky top-0 z-10 ${headBg}`}>
            <tr>
              <th
                className={`border ${borderColor} px-2 py-1.5 text-center font-bold whitespace-nowrap sticky left-0 z-20 ${headBg}`}
              >
                #
              </th>
              {visibleHeaders.map((h) => (
                <th
                  key={h}
                  className={`border ${borderColor} px-2 py-1.5 text-center font-bold whitespace-nowrap max-w-[140px]`}
                  title={h}
                >
                  <span className="block truncate max-w-[120px] mx-auto">{h}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleHeaders.length + 1}
                  className={`border ${borderColor} px-3 py-6 text-center text-slate-400`}
                >
                  {lang === 'bn' ? 'কোনো রো নেই' : 'No rows'}
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.rowIndex} className={cellHover}>
                  <td
                    className={`border ${borderColor} px-2 py-1 text-center font-mono text-slate-400 sticky left-0 z-10 ${
                      isDarkMode ? 'bg-slate-900/95' : 'bg-white/95'
                    }`}
                  >
                    {row.rowIndex}
                  </td>
                  {visibleHeaders.map((col) => {
                    const val = row.cells[col] ?? '';
                    const isEmpty = !String(val).trim();
                    return (
                      <td
                        key={col}
                        onDoubleClick={() => handleOpenEdit(row, col)}
                        className={`border ${borderColor} px-2 py-1 text-center whitespace-nowrap max-w-[140px] cursor-pointer select-text ${
                          isEmpty
                            ? isDarkMode
                              ? 'bg-amber-500/5 text-slate-500'
                              : 'bg-amber-50 text-slate-400'
                            : isDarkMode
                            ? 'text-slate-200'
                            : 'text-slate-800'
                        }`}
                        title={String(val)}
                      >
                        <span className="block truncate max-w-[120px] mx-auto">
                          {String(val) || '·'}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Inline edit modal */}
      {editingCell && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveInline}
            className={`${cardStyle} rounded-2xl p-4 w-full max-w-md space-y-3 shadow-2xl`}
          >
            <div className={`text-sm font-bold ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>
              {editingCell.columnName}
              <span className="text-xs font-normal text-slate-400 ml-2">
                #{editingCell.serialNo}
              </span>
            </div>
            <input
              autoFocus
              value={editInput}
              onChange={(e) => setEditInput(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-sm ${inputStyle} focus:outline-none`}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="px-3 py-1.5 rounded-lg text-xs border border-slate-600 text-slate-300 cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold text-white ${activeTheme.accentBg} cursor-pointer`}
              >
                {isSubmitting ? '…' : lang === 'bn' ? 'সেভ' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
