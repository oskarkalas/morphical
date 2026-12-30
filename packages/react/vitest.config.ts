import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';

export default defineConfig({
  plugins: [react()],
  // Pre-bundle dependencies, otherwise Vite optimizes them during the run and the first test file fails.
  optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client', 'react-aria', 'lucide-react', 'dom-accessibility-api', 'vitest-browser-react', 'mdast-util-from-markdown', 'mdast-util-gfm-table', 'micromark-extension-gfm-table'] },
  test: {
    include: ['test/**/*.test.tsx'],
    browser: {
      // Viewport for resize scenarios (narrow 360, medium 768, wide 1280 px), default wide.
      viewport: { width: 1280, height: 800 },
      enabled: true,
      headless: true,
      // Clipboard write for CopyButton (BHV-22): headless Chromium grants it only with the permission.
      provider: playwright({ contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }),
      instances: [{ browser: 'chromium' }],
    },
  },
});
