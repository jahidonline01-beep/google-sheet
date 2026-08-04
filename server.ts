import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Health Check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'Google Sheets Auto-Fill Backend' });
  });

  // API Proxy Route: Fetch Google Sheet Data via Web App URL or Google Sheet Link
  app.post('/api/sheets/fetch', async (req: Request, res: Response) => {
    try {
      let { webAppUrl } = req.body;
      if (!webAppUrl || typeof webAppUrl !== 'string') {
        res.status(400).json({ success: false, error: 'Web App URL is required' });
        return;
      }

      webAppUrl = webAppUrl.trim();

      // Check if user pasted standard Google Sheet edit link instead of Web App URL
      const sheetIdMatch = webAppUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
      if (sheetIdMatch && !webAppUrl.includes('script.google.com')) {
        const sheetId = sheetIdMatch[1];
        const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json`;
        
        const gvizRes = await fetch(gvizUrl);
        if (gvizRes.ok) {
          const rawText = await gvizRes.text();
          const jsonText = rawText.replace(/^[^{]*\(/, '').replace(/\);?\s*$/, '');
          const parsed = JSON.parse(jsonText);

          if (parsed && parsed.table) {
            const cols = parsed.table.cols || [];
            const rawRows = parsed.table.rows || [];

            const headers = cols.map((c: any, idx: number) => (c && c.label) ? c.label : `Column_${idx + 1}`);
            
            const rows = rawRows.map((r: any, rIdx: number) => {
              const cells: Record<string, string> = {};
              const emptyCols: string[] = [];
              const cVals = r.c || [];

              headers.forEach((hName: string, cIdx: number) => {
                const cellObj = cVals[cIdx];
                const val = cellObj && cellObj.v !== null && cellObj.v !== undefined ? String(cellObj.v).trim() : '';
                cells[hName] = val;
                if (!val) emptyCols.push(hName);
              });

              const serialNo = cells[headers[0]] || `SL-${rIdx + 2}`;

              return {
                rowIndex: rIdx + 2,
                serialNo,
                cells,
                emptyColumns: emptyCols,
              };
            });

            res.json({
              success: true,
              sheetName: 'Google Sheet (View Only)',
              headers,
              serialColumnName: headers[0] || 'SL',
              totalRows: rows.length,
              rows,
              notice: 'Loaded via public Sheet link (Read-only mode). Deploy Web App script to enable live writing!',
            });
            return;
          }
        }
      }

      // Fetch from Google Apps Script Web App
      const response = await fetch(webAppUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        redirect: 'follow',
      });

      if (!response.ok) {
        res.status(response.status).json({
          success: false,
          error: `Google Apps Script returned status ${response.status}. Ensure deployment is 'Anyone' access.`,
        });
        return;
      }

      const data = await response.json();
      res.json(data);
    } catch (error: any) {
      console.error('Error fetching sheet data:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch data from Google Sheet. Check URL or script permissions.',
      });
    }
  });

  // API Proxy Route: Update Google Sheet Empty Cell
  app.post('/api/sheets/update', async (req: Request, res: Response) => {
    try {
      let { webAppUrl, serialNo, columnName, newValue, rowIndex } = req.body;

      if (!webAppUrl) {
        res.status(400).json({ success: false, error: 'Web App URL is required' });
        return;
      }

      webAppUrl = String(webAppUrl).trim();

      if (!columnName || newValue === undefined) {
        res.status(400).json({ success: false, error: 'Column name and new value are required' });
        return;
      }

      const response = await fetch(webAppUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serialNo,
          columnName,
          newValue,
          rowIndex,
        }),
      });

      if (!response.ok) {
        res.status(response.status).json({
          success: false,
          error: `Sheet update failed with status ${response.status}`,
        });
        return;
      }

      const result = await response.json();
      res.json(result);
    } catch (error: any) {
      console.error('Error updating sheet cell:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to submit data to Google Sheet.',
      });
    }
  });

  // Vite middleware setup for dev vs static serve for prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
