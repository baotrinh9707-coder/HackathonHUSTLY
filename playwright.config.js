import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4174';

export default defineConfig({
  testDir: './tests/browser',
  outputDir: './test-results/browser',
  workers: 2,
  use: { baseURL, viewport: { width: 639, height: 669 } },
  webServer: {
    command: 'npm start',
    url: baseURL,
    env: { HOST: '127.0.0.1', PORT: '4174', OPENAI_API_KEY: '', OPENAI_MODEL: '', GEMINI_API_KEY: '', HUSTLY_PEOPLE_FILE: ':memory:' },
    reuseExistingServer: false,
  },
});

