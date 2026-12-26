import { defineConfig } from '@playwright/test';

// The kit config gate on its own, with no dev server. A broken `sveltekit(...)` call
// stops the dev server from starting, and in the main config that shows only as a
// 120 s webServer timeout; here it fails at once and names the error.
export default defineConfig({
	testDir: './tests',
	testMatch: 'kit-config.spec.ts',
	reporter: process.env.CI ? 'github' : 'list'
});
