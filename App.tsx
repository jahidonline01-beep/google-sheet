import React, { useState, useEffect, useRef } from 'react';
import { Header } from './Header';
import { SheetConnectionCard } from './SheetConnectionCard';
import { ColumnConfigCard } from './ColumnConfigCard';
import { SheetScannerTableView } from './SheetScannerTableView';
import { UnsortedRawDataInbox } from './UnsortedRawDataInbox';

import { ConnectionConfig, SheetData, ProcessingMatchResult } from './types';
import { Language } from './translations';
import { Theme, themes } from './theme';

export function App() {
  // Language state (default English)
  const [lang, setLang] = useState<Language>('en');

  // Theme state (default 'emerald')
  const [currentTheme, setCurrentTheme] = useState<Theme>('emerald');

  // Dark/Light mode state (default dark mode = true)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);

  // Connection Configuration State
  const [config, setConfig] = useState<ConnectionConfig>({
    webAppUrl: '',
    sheetLink: '',
    isConnected: false,
    statusText: '',
  });

  // Current Google Sheet Data State
  const [sheetData, setSheetData] = useState<SheetData>({
    sheetName: '',
    headers: [],
    rows: [],
    totalRows: 0,
    totalEmptyCells: 0,
    serialColumnName: '',
    startColumn: '',
    endColumn: '',
    lastScannedAt: '',
  });

  // Column Configuration State
  const [serialColumn, setSerialColumn] = useState<string>('');
  const [startColumn, setStartColumn] = useState<string>('');
  const [endColumn, setEndColumn] = useState<string>('');

  // Processing Results Audit Log State
  const [processingResults, setProcessingResults] = useState<ProcessingMatchResult[]>([]);
  // Undo: list of cell changes from last batch [{rowIndex, serialNo, columnName, oldValue, newValue}]
  const [undoStack, setUndoStack] = useState<
    { rowIndex: number; serialNo: string; columnName: string; oldValue: string; newValue: string }[]
  >([]);

  // Loader States
  const [isScanning, setIsScanning] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3200);
  };

  const [pendingUrl, setPendingUrl] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('sheet_webapp_url');
      return saved && saved.includes('script.google.com') ? saved : null;
    } catch {
      return null;
    }
  });


  const toggleLanguage = () => {
    setLang((prev) => (prev === 'bn' ? 'en' : 'bn'));
  };

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => !prev);
  };

  const activeTheme = themes[currentTheme];

  // Helper: Get active columns list within start-to-end range
  const getActiveColumnRange = (headers: string[]): string[] => {
    if (!headers || headers.length === 0) return [];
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

    return headers.slice(minIdx, maxIdx + 1);
  };


  // Duplicate headers (two INBOX) → INBOX, INBOX (2)
  const uniquifyHeaders = (headers: string[]): string[] => {
    const seen: Record<string, number> = {};
    return headers.map((h, i) => {
      const base = (h || `Column_${i + 1}`).trim();
      if (!seen[base]) {
        seen[base] = 1;
        return base;
      }
      seen[base] += 1;
      return `${base} (${seen[base]})`;
    });
  };

  const uniquifyRowsCells = (
    headers: string[],
    rows: { rowIndex: number; serialNo: string; cells: Record<string, string>; emptyColumns: string[] }[]
  ) => {
    // If cells already use unique keys, keep; else rebuild is not possible without values array.
    // Trust headers order — re-key is only needed when script already sent unique names.
    return rows.map((r) => {
      const cells = { ...r.cells };
      // Ensure every unique header has a key
      headers.forEach((h) => {
        if (cells[h] === undefined) {
          // try base name without (2)
          const base = h.replace(/\s*\(\d+\)$/, '');
          if (cells[base] !== undefined && h !== base) {
            // don't copy — would duplicate same value into both; leave empty if missing
          }
        }
      });
      return { ...r, cells };
    });
  };

  // Calculate total empty cells in selected active range
  const calculateEmptyCellsInRange = (): number => {
    const activeCols = getActiveColumnRange(sheetData.headers);
    let count = 0;

    sheetData.rows.forEach((row) => {
      activeCols.forEach((col) => {
        const val = row.cells[col];
        if (val === undefined || val === null || String(val).trim() === '') {
          count++;
        }
      });
    });

    return count;
  };

  // Auto-detect serial column from headers
  const autoDetectColumns = (headers: string[]) => {
    if (!headers || headers.length === 0) return;

    const listingCol = headers.find((h) =>
      /number of listing|listing|serial|sl/i.test(h)
    );

    if (listingCol) {
      setSerialColumn(listingCol);
    } else if (headers.length > 0) {
      setSerialColumn(headers[0]);
    }

    const nonSerialHeaders = headers.filter((h) => h !== (listingCol || headers[0]));
    if (nonSerialHeaders.length > 0) {
      setStartColumn(nonSerialHeaders[0]);
      setEndColumn(nonSerialHeaders[nonSerialHeaders.length - 1]);
    }
  };


  // Normalize Apps Script / Sheet URL
  const normalizeWebAppUrl = (url: string): string => {
    let u = url.trim();
    // Ensure /exec form for Apps Script deployments
    if (u.includes('script.google.com') && u.includes('/dev')) {
      // leave as is for test deployments
    }
    return u;
  };

  const fetchSheetFromUrl = async (webAppUrl: string) => {
    const url = normalizeWebAppUrl(webAppUrl);

    // Direct call to Google Apps Script Web App (works in Electron + browser)
    if (url.includes('script.google.com')) {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
      });
      if (!response.ok) {
        throw new Error(`Script returned ${response.status}. Deploy as Web App with access: Anyone.`);
      }
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'Failed to load sheet');
      }
      return data;
    }

    // Fallback: try local proxy (dev server only)
    try {
      const response = await fetch('/api/sheets/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webAppUrl: url }),
      });
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'Connection failed');
      }
      return data;
    } catch (e: any) {
      throw new Error(
        e.message ||
          'Use Google Apps Script Web App URL (script.google.com/.../exec). Plain sheet links cannot write.'
      );
    }
  };

  const handleConnectSheet = async (webAppUrl: string) => {
    setIsConnecting(true);
    try {
      const data = await fetchSheetFromUrl(webAppUrl);
      setIsConnecting(false);

      localStorage.setItem('sheet_webapp_url', webAppUrl.trim());
      setConfig({
        webAppUrl: webAppUrl.trim(),
        sheetLink: '',
        isConnected: true,
        statusText: 'Connected',
      });
      showToast(lang === 'bn' ? 'কানেক্ট সফল!' : 'Connected!', true);

      const headers: string[] = uniquifyHeaders(data.headers || []);
      const rawRows: any[] = data.rows || [];
      const rows = rawRows.map((r) => ({
        rowIndex: r.rowIndex,
        serialNo: r.serialNo,
        cells: r.cells || {},
        emptyColumns: r.emptyColumns || [],
      }));

      setSheetData({
        sheetName: data.sheetName || 'Google Sheet',
        headers,
        rows,
        totalRows: rows.length,
        totalEmptyCells: 0,
        serialColumnName: data.serialColumnName || headers[0] || 'Number of Listing',
        startColumn: headers[1] || headers[0] || '',
        endColumn: headers[headers.length - 1] || '',
        lastScannedAt: new Date().toLocaleTimeString(),
      });

      autoDetectColumns(headers);
    } catch (err: any) {
      setIsConnecting(false);
      setConfig((prev) => ({
        ...prev,
        isConnected: false,
        statusText: err.message || 'Connection failed',
      }));
      showToast(err.message || 'Failed', false);
    }
  };

  const handleClearConnection = () => {
    localStorage.removeItem('sheet_webapp_url');
    setConfig({ webAppUrl: '', sheetLink: '', isConnected: false, statusText: '' });
    setSheetData({
      sheetName: '',
      headers: [],
      rows: [],
      totalRows: 0,
      totalEmptyCells: 0,
      serialColumnName: '',
      startColumn: '',
      endColumn: '',
      lastScannedAt: '',
    });
    setSerialColumn('');
    setStartColumn('');
    setEndColumn('');
    setProcessingResults([]);
    setUndoStack([]);
    showToast(lang === 'bn' ? 'ডিসকানেক্ট হয়েছে' : 'Disconnected', true);
  };


  // Auto-connect saved URL once on load
  useEffect(() => {
    if (pendingUrl) {
      const u = pendingUrl;
      setPendingUrl(null);
      handleConnectSheet(u);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingUrl]);

  const handleScanSheet = async () => {
    if (!config.webAppUrl || config.webAppUrl === 'demo') {
      return;
    }
    setIsScanning(true);
    try {
      const data = await fetchSheetFromUrl(config.webAppUrl);
      setIsScanning(false);
      if (data.success) {
        const headers: string[] = uniquifyHeaders(data.headers || []);
        const rawRows: any[] = data.rows || [];
        const rows = rawRows.map((r) => ({
          rowIndex: r.rowIndex,
          serialNo: r.serialNo,
          cells: r.cells || {},
          emptyColumns: r.emptyColumns || [],
        }));
        setSheetData({
          sheetName: data.sheetName || 'Google Sheet',
          headers,
          rows,
          totalRows: rows.length,
          totalEmptyCells: 0,
          serialColumnName: data.serialColumnName || headers[0] || 'Number of Listing',
          startColumn: startColumn || headers[1] || headers[0] || '',
          endColumn: endColumn || headers[headers.length - 1] || '',
          lastScannedAt: new Date().toLocaleTimeString(),
        });
        showToast(lang === 'bn' ? 'স্ক্যান সম্পন্ন' : 'Scan complete', true);
      }
    } catch (err) {
      console.error('Scan error:', err);
      setIsScanning(false);
      showToast(lang === 'bn' ? 'স্ক্যান ব্যর্থ' : 'Scan failed', false);
    }
  };



  // Local state only (no network) — used during batch for speed
  const applyLocalCellUpdate = (
    serialNo: string,
    columnName: string,
    newValue: string,
    rowIndex?: number
  ) => {
    setSheetData((prev) => {
      const updatedRows = prev.rows.map((row) => {
        if (
          row.rowIndex === rowIndex ||
          row.serialNo === serialNo ||
          (row.cells[serialColumn] && row.cells[serialColumn] === serialNo)
        ) {
          const updatedCells = { ...row.cells, [columnName]: newValue };
          const emptyColumns = Object.entries(updatedCells)
            .filter(([, v]) => !v || String(v).trim() === '')
            .map(([k]) => k);
          return { ...row, cells: updatedCells, emptyColumns };
        }
        return row;
      });
      return { ...prev, rows: updatedRows };
    });
  };

  // Single cell update (inline edit) — network + local
  const handleCellQuickUpdate = async (
    serialNo: string,
    columnName: string,
    newValue: string,
    rowIndex?: number
  ): Promise<boolean> => {
    applyLocalCellUpdate(serialNo, columnName, newValue, rowIndex);

    if (config.webAppUrl && config.webAppUrl !== 'demo') {
      try {
        const url = config.webAppUrl.trim();
        if (url.includes('script.google.com')) {
          await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              serialNo,
              columnName,
              columnIndex: sheetData.headers.indexOf(columnName),
              newValue,
              rowIndex,
            }),
            redirect: 'follow',
          });
        }
      } catch (e) {
        console.error('cell update error', e);
        return false;
      }
    }
    return true;
  };

  // One network call for many cell updates
  const pushBatchToSheet = async (
    updates: { serialNo: string; columnName: string; newValue: string; rowIndex?: number }[]
  ) => {
    if (!updates.length || !config.webAppUrl || config.webAppUrl === 'demo') return;
    const url = config.webAppUrl.trim();
    if (!url.includes('script.google.com')) return;
    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
        redirect: 'follow',
      });
    } catch (e) {
      console.error('batch push error', e);
    }
  };

  const splitPasteCells = (line: string): string[] => {
    // Keep empty cells so trailing columns align (Google Sheets paste)
    if (line.includes('\t')) return line.split('\t').map((c) => c.trim());
    if (line.includes('|')) return line.split('|').map((c) => c.trim());
    return [line.trim()];
  };

  const getRowSerial = (row: any): string =>
    String(
      row.cells[serialColumn] ||
        row.cells['Number of Listing'] ||
        row.serialNo ||
        ''
    ).trim();

  // Multi-column batch autofill — fast (local first, one network batch)
  const handleProcessBatchRawLines = async (
    rawLines: string[],
    targetColOverride?: string
  ): Promise<ProcessingMatchResult[]> => {
    setIsProcessing(true);
    const results: ProcessingMatchResult[] = [];
    const batchUndo: {
      rowIndex: number;
      serialNo: string;
      columnName: string;
      oldValue: string;
      newValue: string;
    }[] = [];
    const networkUpdates: {
      serialNo: string;
      columnName: string;
      newValue: string;
      rowIndex?: number;
    }[] = [];

    const headers = sheetData.headers || [];
    const activeCols = getActiveColumnRange(headers);
    const serialIdx = Math.max(0, headers.indexOf(serialColumn));
    const colsAfterSerial = headers
      .slice(serialIdx + 1)
      .filter((h) => h && h !== serialColumn);
    const writableCols = (
      activeCols.length > 0 ? activeCols : headers
    ).filter((h) => h !== serialColumn && h !== 'Number of Listing');

    const buildTargetSequence = (valueCount: number, fullCellCount: number): string[] => {
      // Full row paste matching header count → map every header by index
      if (fullCellCount === headers.length && fullCellCount > 1) {
        return headers;
      }
      // Full row matching active range length
      if (fullCellCount === activeCols.length && activeCols.length > 1) {
        return activeCols;
      }
      if (valueCount <= 1) {
        if (targetColOverride && headers.includes(targetColOverride)) {
          return [targetColOverride];
        }
        return writableCols;
      }
      if (targetColOverride && headers.includes(targetColOverride)) {
        const i = headers.indexOf(targetColOverride);
        return headers.slice(i);
      }
      // Multi: active range first (includes all columns through End)
      if (writableCols.length > 0) return writableCols;
      if (colsAfterSerial.length > 0) return colsAfterSerial;
      return writableCols;
    };

    // Work on a mutable snapshot so sequential lines see previous writes
    let liveRows = sheetData.rows.map((r) => ({
      ...r,
      cells: { ...r.cells },
    }));

    for (const rawLine of rawLines) {
      const trimmedLine = rawLine.trim();
      if (!trimmedLine) continue;

      const rawCells = splitPasteCells(trimmedLine);
      // For tab/pipe rows keep empties; for single-blob drop pure empties
      const cells =
        trimmedLine.includes('\t') || trimmedLine.includes('|')
          ? rawCells
          : rawCells.filter((c) => c.length > 0);

      let matchedRow: (typeof liveRows)[0] | null = null;
      let serialTokenIdx = -1;

      for (let ti = 0; ti < cells.length; ti++) {
        const token = cells[ti].trim().toLowerCase();
        if (token.length < 2) continue;
        const found = liveRows.find((r) => getRowSerial(r).toLowerCase() === token);
        if (found) {
          matchedRow = found;
          serialTokenIdx = ti;
          break;
        }
      }

      if (!matchedRow) {
        matchedRow =
          liveRows.find((row) => {
            const s = getRowSerial(row).toLowerCase();
            return s && trimmedLine.toLowerCase().includes(s);
          }) || null;
      }

      if (!matchedRow) {
        results.push({
          id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
          timestamp: new Date().toLocaleTimeString(),
          rawInputLine: rawLine,
          matchedSerial: 'Not Found',
          matchedRowIndex: null,
          targetColumn: 'N/A',
          insertedValue: 'N/A',
          status: 'serial_not_found',
          message: 'Serial not found.',
        });
        continue;
      }

      const matchedSerialVal = getRowSerial(matchedRow);

      let values: string[] = [];
      if (serialTokenIdx >= 0) {
        values = cells.filter((_, i) => i !== serialTokenIdx);
      } else {
        values = cells.filter(
          (c) => c.trim().toLowerCase() !== matchedSerialVal.toLowerCase()
        );
      }

      if (values.length === 0) {
        const escapeRegExp = (str: string) =>
          str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const stripped = trimmedLine
          .replace(new RegExp(escapeRegExp(matchedSerialVal), 'gi'), '')
          .replace(/^[:\-\s,|]+|[:\-\s,|]+$/g, '')
          .trim();
        if (stripped) values = [stripped];
      }

      if (values.length === 0) {
        results.push({
          id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
          timestamp: new Date().toLocaleTimeString(),
          rawInputLine: rawLine,
          matchedSerial: matchedSerialVal,
          matchedRowIndex: matchedRow.rowIndex,
          targetColumn: 'N/A',
          insertedValue: 'N/A',
          status: 'failed',
          message: `Serial [${matchedSerialVal}] — no value.`,
        });
        continue;
      }

      let colSequence: string[] = [];
      let mapValues: string[] = values;

      if (cells.length === headers.length && cells.length > 1) {
        colSequence = headers;
        mapValues = cells;
      } else if (activeCols.length > 1 && cells.length === activeCols.length) {
        colSequence = activeCols;
        mapValues = cells;
      } else if (
        serialTokenIdx >= 0 &&
        cells.length - serialTokenIdx - 1 > 0 &&
        activeCols.length > 0
      ) {
        // values after serial → columns in active range (skip serial col in range)
        colSequence = activeCols.filter(
          (h) => h !== serialColumn && h !== 'Number of Listing'
        );
        mapValues = cells.slice(serialTokenIdx + 1);
      } else {
        colSequence = buildTargetSequence(values.length, cells.length);
        mapValues = values;
      }

      const written: string[] = [];
      let valueIdx = 0;

      for (let ci = 0; ci < colSequence.length && valueIdx < mapValues.length; ci++) {
        const col = colSequence[ci];
        const newVal = mapValues[valueIdx];
        valueIdx++;

        if (col === serialColumn || col === 'Number of Listing') continue;
        if (newVal === undefined || String(newVal).trim() === '') continue;

        const oldVal = String(matchedRow.cells[col] ?? '');

        batchUndo.push({
          rowIndex: matchedRow.rowIndex,
          serialNo: matchedSerialVal,
          columnName: col,
          oldValue: oldVal,
          newValue: String(newVal),
        });
        networkUpdates.push({
          serialNo: matchedSerialVal,
          columnName: col,
          columnIndex: headers.indexOf(col),
          newValue: String(newVal),
          rowIndex: matchedRow.rowIndex,
        });

        matchedRow.cells[col] = String(newVal);
        written.push(`${col}=${newVal}`);
      }

      if (written.length === 0) {
        results.push({
          id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
          timestamp: new Date().toLocaleTimeString(),
          rawInputLine: rawLine,
          matchedSerial: matchedSerialVal,
          matchedRowIndex: matchedRow.rowIndex,
          targetColumn: 'None',
          insertedValue: 'N/A',
          status: 'no_empty_cell',
          message: `Serial [${matchedSerialVal}] — no columns.`,
        });
        continue;
      }

      results.push({
        id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
        timestamp: new Date().toLocaleTimeString(),
        rawInputLine: rawLine,
        matchedSerial: matchedSerialVal,
        matchedRowIndex: matchedRow.rowIndex,
        targetColumn: written.map((w) => w.split('=')[0]).join(', '),
        insertedValue: written.map((w) => w.split('=').slice(1).join('=')).join(' | '),
        status: 'matched_and_updated',
        message: `#${matchedSerialVal} → ${written.join(' | ')}`,
      });
    }

    // Apply all local UI updates once
    if (networkUpdates.length > 0) {
      setSheetData((prev) => {
        const rowMap = new Map(liveRows.map((r) => [r.rowIndex, r]));
        return {
          ...prev,
          rows: prev.rows.map((r) => {
            const live = rowMap.get(r.rowIndex);
            return live ? { ...live, cells: { ...live.cells } } : r;
          }),
        };
      });
      // One network round-trip
      await pushBatchToSheet(networkUpdates);
      setUndoStack(batchUndo);
    }

    setIsProcessing(false);
    setProcessingResults((prev) => [...results, ...prev]);
    const ok = results.filter((r) => r.status === 'matched_and_updated').length;
    showToast(
      lang === 'bn' ? `✓ ${ok} লাইন অটো-ফিল সম্পন্ন` : `✓ ${ok} lines auto-filled`,
      true
    );
    return results;
  };

  // Undo — local instant + one batch network restore
  const handleUndoLastBatch = async () => {
    if (undoStack.length === 0) {
      showToast(lang === 'bn' ? 'আনডু নেই' : 'Nothing to undo', false);
      return;
    }
    showToast(lang === 'bn' ? 'আনডু চলছে…' : 'Undoing…', true);
    const items = [...undoStack];
    // local restore
    setSheetData((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => {
        let cells = { ...row.cells };
        items.forEach((it) => {
          if (row.rowIndex === it.rowIndex || row.serialNo === it.serialNo) {
            cells[it.columnName] = it.oldValue;
          }
        });
        return { ...row, cells };
      }),
    }));
    await pushBatchToSheet(
      items.map((it) => ({
        serialNo: it.serialNo,
        columnName: it.columnName,
        newValue: it.oldValue,
        rowIndex: it.rowIndex,
      }))
    );
    setUndoStack([]);
    showToast(lang === 'bn' ? '✓ আনডু সম্পন্ন' : '✓ Undo complete', true);
  };


  const emptyCellsCount = calculateEmptyCellsInRange();

  return (
    <div className={`min-h-screen transition-colors duration-300 font-sans antialiased flex flex-col ${
      isDarkMode 
        ? `${activeTheme.primaryBgDark} text-slate-100 selection:bg-emerald-500 selection:text-slate-950` 
        : `${activeTheme.primaryBgLight} text-slate-900 selection:bg-indigo-500 selection:text-white`
    }`}>
      {/* Top Header Navigation */}
      <Header
        config={config}
        onScanSheet={handleScanSheet}
        isScanning={isScanning}
        lang={lang}
        onToggleLang={toggleLanguage}
        currentTheme={currentTheme}
        onSelectTheme={setCurrentTheme}
        isDarkMode={isDarkMode}
        onToggleDarkMode={toggleDarkMode}
      />

      {/* Main Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3.5 md:p-6 space-y-4 md:space-y-5">
        {/* Card 1: Connection */}
        <SheetConnectionCard
          config={config}
          onConnect={handleConnectSheet}
          onClear={handleClearConnection}
          isConnecting={isConnecting}
          lang={lang}
          currentTheme={currentTheme}
          isDarkMode={isDarkMode}
        />

        {/* Card 2: Range Config */}
        <ColumnConfigCard
          sheetData={sheetData}
          serialColumn={serialColumn}
          onSerialColumnChange={setSerialColumn}
          startColumn={startColumn}
          onStartColumnChange={setStartColumn}
          endColumn={endColumn}
          onEndColumnChange={setEndColumn}
          emptyCellsInRangeCount={emptyCellsCount}
          lang={lang}
          currentTheme={currentTheme}
          isDarkMode={isDarkMode}
        />

        {/* Card 3: Live Table */}
        <SheetScannerTableView
          sheetData={sheetData}
          isScanning={isScanning}
          onScanSheet={handleScanSheet}
          activeStartCol={startColumn}
          activeEndCol={endColumn}
          onCellQuickUpdate={handleCellQuickUpdate}
          lang={lang}
          currentTheme={currentTheme}
          isDarkMode={isDarkMode}
        />

        {/* Card 4: Unsorted Raw Data Inbox */}
        <UnsortedRawDataInbox
          sheetData={sheetData}
          serialColumn={serialColumn}
          startColumn={startColumn}
          endColumn={endColumn}
          onProcessBatch={handleProcessBatchRawLines}
          onUndoBatch={handleUndoLastBatch}
          canUndo={undoStack.length > 0}
          isProcessing={isProcessing}
          lang={lang}
          currentTheme={currentTheme}
          isDarkMode={isDarkMode}
        />

        {/* Stats dashboard only */}
        <div
          className={`${
            isDarkMode ? activeTheme.cardBgDark : activeTheme.cardBgLight
          } rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3 md:gap-6`}
        >
          <div className="flex items-center gap-2">
            <span className={`text-[10px] uppercase tracking-wider font-semibold ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Rows</span>
            <span className={`text-sm font-bold font-mono ${activeTheme.accentColor}`}>{sheetData.totalRows || sheetData.rows.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-[10px] uppercase tracking-wider font-semibold ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Empty</span>
            <span className="text-sm font-bold font-mono text-amber-400">{emptyCellsCount}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-[10px] uppercase tracking-wider font-semibold ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Filled</span>
            <span className="text-sm font-bold font-mono text-emerald-400">
              {processingResults.filter((r) => r.status === 'matched_and_updated').length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-[10px] uppercase tracking-wider font-semibold ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Missed</span>
            <span className="text-sm font-bold font-mono text-rose-400">
              {processingResults.filter((r) => r.status === 'serial_not_found').length}
            </span>
          </div>
        </div>
      </main>

      {/* Success / Error Toast */}
      {toast && (
        <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-2xl shadow-2xl text-sm font-semibold border backdrop-blur-xl animate-in fade-in slide-in-from-bottom-4 ${
          toast.ok
            ? 'bg-emerald-600/95 border-emerald-400/40 text-white'
            : 'bg-rose-600/95 border-rose-400/40 text-white'
        }`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}


export default App;
