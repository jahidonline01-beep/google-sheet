import JSZip from 'jszip';
import { generateGoogleAppsScriptCode } from './googleAppsScript';

export async function downloadProjectZip(): Promise<void> {
  const zip = new JSZip();

  // Root config files
  zip.file(
    'package.json',
    JSON.stringify(
      {
        name: 'google-sheet-empty-cell-updater',
        private: true,
        version: '1.0.0',
        type: 'module',
        scripts: {
          dev: 'tsx server.ts',
          build: 'vite build && esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs',
          start: 'node dist/server.cjs',
        },
        dependencies: {
          '@google/genai': '^2.4.0',
          '@tailwindcss/vite': '^4.1.14',
          '@vitejs/plugin-react': '^5.0.4',
          dotenv: '^17.2.3',
          express: '^4.21.2',
          jszip: '^3.10.1',
          'lucide-react': '^0.546.0',
          motion: '^12.23.24',
          react: '^19.0.1',
          'react-dom': '^19.0.1',
          vite: '^6.2.3',
        },
        devDependencies: {
          '@types/express': '^4.17.21',
          '@types/node': '^22.14.0',
          autoprefixer: '^10.4.21',
          esbuild: '^0.25.0',
          tailwindcss: '^4.1.14',
          tsx: '^4.21.0',
          typescript: '~5.8.2',
        },
      },
      null,
      2
    )
  );

  zip.file(
    'index.html',
    `<!doctype html>
<html lang="bn">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Google Sheets Empty Cell Updater</title>
  </head>
  <body class="bg-slate-900 text-slate-100 min-h-screen">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>`
  );

  zip.file(
    'vite.config.ts',
    `import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
});`
  );

  zip.file(
    'tsconfig.json',
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          useDefineForClassFields: false,
          module: 'ESNext',
          lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          skipLibCheck: true,
          moduleResolution: 'bundler',
          isolatedModules: true,
          moduleDetection: 'force',
          allowJs: true,
          jsx: 'react-jsx',
          paths: { '@/*': ['./*'] },
          noEmit: true,
        },
      },
      null,
      2
    )
  );

  zip.file(
    'README.md',
    `# Google Sheets Empty Cell Updater Application (গুগল শীটস ফাঁকা ঘর আপডেট অ্যাপ)

এই অ্যাপ্লিকেশনটি সরাসরি আপনার Google Sheet-এর সাথে যুক্ত হয়ে সিরিয়াল নম্বর অনুযায়ী ফাঁকা ঘরসমূহ (Empty Cells) স্ক্যান করে এবং সরাসরি ডেটা ইনপুট ও আপডেট করার সুবিধা প্রদান করে।

## 🚀 হাউ টু রান (How to Run Locally)

1. ZIP ফাইলটি Unzip করুন।
2. টার্মিনালে খুলুন এবং নির্ভরতা ইনস্টল করুন:
   \`\`\`bash
   npm install
   \`\`\`
3. ডেভেলপমেন্ট সার্ভার চালু করুন:
   \`\`\`bash
   npm run dev
   \`\`\`
4. ব্রাউজারে \`http://localhost:3000\` এ ভিজিট করুন।

## 📱 GitHub এ পুশ করা ও APK / Desktop App তৈরি করার উপায়

### ১. GitHub এ পুশ করার নিয়ম:
\`\`\`bash
git init
git add .
git commit -m "Initial commit - Google Sheets Cell Updater"
git branch -M main
git remote add origin https://github.com/your-username/google-sheet-updater.git
git push -u origin main
\`\`\`

### ২. Android APK তৈরি (Capacitor / Cordova দিয়ে):
\`\`\`bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "SheetUpdater" "com.sheetupdater.app"
npm run build
npx cap add android
npx cap copy
npx cap open android
\`\`\`
Android Studio খুললে Build -> Build APK(s) দিয়ে সহজে APK জেনারেট করে নিতে পারবেন।

### ৩. Google Apps Script সেটআপ:
Google Sheet এর \`Extensions > Apps Script\` এ গিয়ে \`google-apps-script.gs\` কোডটি পেস্ট করুন এবং Deploy as Web App (Anyone access) সিলেক্ট করুন।
`
  );

  zip.file('google-apps-script.gs', generateGoogleAppsScriptCode());

  // Generate blob and trigger browser download
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'google-sheet-empty-cell-updater-source.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
