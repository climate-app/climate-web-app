import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
    testDir: './tests', testMatch: '**/*.spec.js',
    use: { baseURL: 'http://127.0.0.1:8081', ...devices['Desktop Chrome'], screenshot: 'only-on-failure' },
    projects: [{ name: 'desktop' }, { name: 'mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' } }],
    webServer: { command: 'npm start', url: 'http://127.0.0.1:8081/healthz', env: { PORT: '8081', USETESTDATA: 'false', INDRAKEY: '', SEARCHKEY: '' }, reuseExistingServer: false }
});
