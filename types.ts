export interface SheetRow {
  rowIndex: number; // 1-based row index in Google Sheet
  serialNo: string; // Extracted Serial Number
  cells: Record<string, string>; // columnName -> cellValue
  emptyColumns: string[]; // List of empty column names within active range
}

export interface SheetData {
  sheetName: string;
  headers: string[];
  rows: SheetRow[];
  totalRows: number;
  totalEmptyCells: number;
  serialColumnName: string;
  startColumn: string;
  endColumn: string;
  lastScannedAt?: string;
}

export interface ConnectionConfig {
  webAppUrl: string;
  sheetLink: string;
  isConnected: boolean;
  statusText: string;
  lastConnectedAt?: string;
}

export interface ProcessingMatchResult {
  id: string;
  timestamp: string;
  rawInputLine: string;
  matchedSerial: string;
  matchedRowIndex: number | null;
  targetColumn: string;
  insertedValue: string;
  status: 'matched_and_updated' | 'serial_not_found' | 'no_empty_cell' | 'failed';
  message: string;
}

export interface ColumnRangeConfig {
  serialColumn: string;
  startColumn: string;
  endColumn: string;
}
