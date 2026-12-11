import { defineConfig } from '@playwright/test';
export default defineConfig({
 testDir:'./tests/browser',
 workers:1,
 use:{baseURL:'http://127.0.0.1:3100',channel:process.env.PLAYWRIGHT_CHANNEL||(process.platform==='win32'?'msedge':undefined)},
 webServer:{command:'npm start',env:{PORT:'3100'},url:'http://127.0.0.1:3100/new',reuseExistingServer:!process.env.CI},
});
