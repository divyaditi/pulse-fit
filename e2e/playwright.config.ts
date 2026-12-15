import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    trace: 'on',
    screenshot: 'on',
    video: 'on',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'python -c "import fastapi, uvicorn" || python -m pip install -r requirements.txt; python -m uvicorn api.main:app --host 127.0.0.1 --port 8000',
      cwd: '../backend',
      url: 'http://127.0.0.1:8000/api/health',
      reuseExistingServer: false,
      timeout: 180000,
    },
    {
      command: 'test -d node_modules || npm install; npm run build; VITE_API_TARGET=http://127.0.0.1:8000 npm run dev -- --host 127.0.0.1 --port 4173',
      cwd: '../frontend',
      url: 'http://127.0.0.1:4173/portal',
      reuseExistingServer: false,
      timeout: 180000,
    },
  ],
});
