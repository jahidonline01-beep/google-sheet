export function generateGoogleAppsScriptCode(): string {
  return `/**
 * Sheet Auto-Fill Pro - Google Apps Script
 * Handles DUPLICATE column names (e.g. two "INBOX" columns)
 * Deploy: Web app | Execute as: Me | Anyone
 */

function getFirstSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ss.getSheets();
  if (!sheets || sheets.length === 0) throw new Error('No sheets found');
  return sheets[0];
}

function responseJSON_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Make headers unique: INBOX, INBOX → INBOX, INBOX (2) */
function uniqueHeaders_(rawHeaders) {
  var seen = {};
  var out = [];
  for (var i = 0; i < rawHeaders.length; i++) {
    var base = String(rawHeaders[i] == null ? '' : rawHeaders[i]).trim() || ('Column_' + (i + 1));
    if (!seen[base]) {
      seen[base] = 1;
      out.push(base);
    } else {
      seen[base]++;
      out.push(base + ' (' + seen[base] + ')');
    }
  }
  return out;
}

function doGet(e) {
  try {
    var sheet = getFirstSheet_();
    var range = sheet.getDataRange();
    var data = range.getDisplayValues();

    if (!data || data.length === 0) {
      return responseJSON_({ success: false, error: 'Sheet is empty' });
    }

    var rawHeaders = data[0].map(function (h) {
      return String(h == null ? '' : h).trim();
    });
    var headers = uniqueHeaders_(rawHeaders);

    var serialColIndex = 0;
    for (var c = 0; c < headers.length; c++) {
      var hLower = rawHeaders[c].toLowerCase();
      if (
        hLower.indexOf('listing') !== -1 ||
        hLower.indexOf('serial') !== -1 ||
        hLower === 'sl' ||
        hLower === 'no' ||
        hLower === '#'
      ) {
        serialColIndex = c;
        break;
      }
    }

    var lastValidRowIndex = 0;
    for (var r = data.length - 1; r >= 1; r--) {
      for (var c2 = 0; c2 < data[r].length; c2++) {
        if (data[r][c2] !== '' && data[r][c2] != null) {
          lastValidRowIndex = r;
          break;
        }
      }
      if (lastValidRowIndex > 0) break;
    }

    var rows = [];
    for (var i = 1; i <= lastValidRowIndex; i++) {
      var rowData = data[i];
      var cells = {};
      var emptyCols = [];

      for (var j = 0; j < headers.length; j++) {
        var hName = headers[j];
        var val = rowData[j] == null ? '' : String(rowData[j]).trim();
        cells[hName] = val;
        if (!val) emptyCols.push(hName);
      }

      var rawSerial =
        rowData[serialColIndex] != null ? String(rowData[serialColIndex]).trim() : '';
      var serialNo = rawSerial || ('ROW-' + (i + 1));

      rows.push({
        rowIndex: i + 1,
        serialNo: serialNo,
        cells: cells,
        emptyColumns: emptyCols,
      });
    }

    return responseJSON_({
      success: true,
      sheetName: sheet.getName(),
      headers: headers,
      rawHeaders: rawHeaders,
      serialColumnName: headers[serialColIndex] || headers[0] || 'SL',
      totalRows: rows.length,
      rows: rows,
    });
  } catch (err) {
    return responseJSON_({ success: false, error: String(err.message || err) });
  }
}

function applyOneUpdate_(sheet, headers, rawHeaders, data, body) {
  var serialNo = body.serialNo != null ? String(body.serialNo).trim() : '';
  var columnName = body.columnName != null ? String(body.columnName).trim() : '';
  var newValue = body.newValue != null ? String(body.newValue) : '';
  var rowIndex = body.rowIndex != null ? Number(body.rowIndex) : null;
  var columnIndex =
    body.columnIndex != null && body.columnIndex !== ''
      ? Number(body.columnIndex)
      : null;

  var colIndex = -1;

  // Prefer explicit 0-based columnIndex
  if (columnIndex != null && !isNaN(columnIndex) && columnIndex >= 0) {
    colIndex = columnIndex;
  }

  // Match unique header name (INBOX vs INBOX (2))
  if (colIndex < 0 && columnName) {
    for (var c = 0; c < headers.length; c++) {
      if (headers[c] === columnName) {
        colIndex = c;
        break;
      }
    }
  }

  // Fallback: first raw header match
  if (colIndex < 0 && columnName) {
    var baseName = columnName.replace(/\s*\(\d+\)$/, '');
    for (var c2 = 0; c2 < rawHeaders.length; c2++) {
      if (rawHeaders[c2] === columnName || rawHeaders[c2] === baseName) {
        colIndex = c2;
        break;
      }
    }
  }

  if (colIndex < 0) {
    return { success: false, error: 'Column not found: ' + columnName };
  }

  var targetRow = null;
  if (rowIndex && rowIndex >= 2 && rowIndex <= data.length) {
    targetRow = rowIndex;
  }

  if (!targetRow && serialNo) {
    var serialColIndex = 0;
    for (var s = 0; s < rawHeaders.length; s++) {
      var hl = String(rawHeaders[s] || '').toLowerCase();
      if (
        hl.indexOf('listing') !== -1 ||
        hl.indexOf('serial') !== -1 ||
        hl === 'sl' ||
        hl === 'no' ||
        hl === '#'
      ) {
        serialColIndex = s;
        break;
      }
    }
    var serialLower = serialNo.toLowerCase();
    for (var r = 1; r < data.length; r++) {
      var cellVal =
        data[r][serialColIndex] != null
          ? String(data[r][serialColIndex]).trim().toLowerCase()
          : '';
      if (cellVal === serialLower) {
        targetRow = r + 1;
        break;
      }
    }
  }

  if (!targetRow) {
    return { success: false, error: 'Row not found: ' + serialNo };
  }

  sheet.getRange(targetRow, colIndex + 1).setValue(newValue);
  return {
    success: true,
    rowIndex: targetRow,
    columnName: headers[colIndex] || columnName,
    columnIndex: colIndex,
    newValue: newValue,
  };
}

function doPost(e) {
  try {
    var body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }

    var sheet = getFirstSheet_();
    var data = sheet.getDataRange().getDisplayValues();
    if (!data || data.length < 1) {
      return responseJSON_({ success: false, error: 'Sheet is empty' });
    }
    var rawHeaders = data[0].map(function (h) {
      return String(h == null ? '' : h).trim();
    });
    var headers = uniqueHeaders_(rawHeaders);

    if (body.updates && body.updates.length) {
      var results = [];
      for (var i = 0; i < body.updates.length; i++) {
        results.push(
          applyOneUpdate_(sheet, headers, rawHeaders, data, body.updates[i])
        );
      }
      SpreadsheetApp.flush();
      return responseJSON_({
        success: true,
        batch: true,
        count: results.length,
        results: results,
        sheetName: sheet.getName(),
      });
    }

    var one = applyOneUpdate_(sheet, headers, rawHeaders, data, body);
    SpreadsheetApp.flush();
    one.sheetName = sheet.getName();
    return responseJSON_(one);
  } catch (err) {
    return responseJSON_({ success: false, error: String(err.message || err) });
  }
}
`;
}
