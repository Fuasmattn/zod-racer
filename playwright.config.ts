import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
// `localhost`, not `127.0.0.1`: vite preview binds [::1] only, so the IPv4
// literal never connects and the webServer wait times out.
const baseURL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './tests/e2e',
  // The smoke tests drive a real Monaco and a real Web Worker that parses a
  // 4MB TypeScript chunk. Generous, because a flaky smoke test is worse than
  // a slow one.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  // Every screen now flies a ZR-1, and the race and the bench fly their own on
  // top of that — so a worker is a WebGL context, not just a tab. Five of them
  // on one GPU starved the scenes that are judged on reaching a state in time
  // (the bench's "cruising", the countdown's "go") and they failed for want of
  // frames rather than for anything wrong. Three leaves them room.
  workers: 3,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  // 'github' annotates the diff but writes nothing to disk, so a red run left
  // nothing behind to look at. The html report is what the workflow uploads;
  // `open: 'never'` keeps it from trying to launch a browser on the runner.
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Against the built app, not the dev server: the worker chunk and
    // /type-env.json resolve differently under hashed assets, and that
    // difference is exactly what a smoke test is for.
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: baseURL,
    timeout: 180_000,
    reuseExistingServer: !process.env['CI'],
  },
})
