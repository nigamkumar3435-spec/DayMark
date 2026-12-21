import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const CHROME = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => fs.existsSync(p));

const BASE = 'https://daymark-app.embarko.app';
const outDir = path.join(process.cwd(), 'assets', 'cap');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});

const ctx = await browser.newContext({
  viewport: { width: 412, height: 892 },
  deviceScaleFactor: 2,
});
const page = await ctx.newPage();

// 1. Landing page mobile
await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 45000 });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(outDir, 'landing.png'), fullPage: false });
console.log('saved landing.png');

// 2. Click Explore seeded demo workspace
await page.getByRole('button', { name: /Explore seeded demo workspace/i }).click();
await page.waitForURL('**/today', { timeout: 30000 });
await page.waitForLoadState('networkidle');
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);

// Full tall page screenshot of /today for smooth scrolling inside phone frame!
await page.screenshot({ path: path.join(outDir, 'today_full.png'), fullPage: true });
await page.screenshot({ path: path.join(outDir, 'today_top.png'), fullPage: false });
console.log('saved today_full.png + today_top.png');

// 3. /habits mobile
await page.goto(BASE + '/habits', { waitUntil: 'networkidle', timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(outDir, 'habits_top.png'), fullPage: false });
console.log('saved habits_top.png');

// 4. /inbox mobile
await page.goto(BASE + '/inbox', { waitUntil: 'networkidle', timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(outDir, 'inbox_top.png'), fullPage: false });
console.log('saved inbox_top.png');

// 5. /history mobile
await page.goto(BASE + '/history', { waitUntil: 'networkidle', timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(outDir, 'history_top.png'), fullPage: false });
console.log('saved history_top.png');

// 6. Dark mode /today
await page.evaluate(() => {
  localStorage.setItem('daymark-theme', 'dark');
  document.documentElement.classList.add('dark');
});
await page.goto(BASE + '/today', { waitUntil: 'networkidle', timeout: 30000 });
await page.evaluate(() => {
  document.documentElement.classList.add('dark');
  return document.fonts.ready;
});
await page.waitForTimeout(350);
await page.screenshot({ path: path.join(outDir, 'today_dark_full.png'), fullPage: true });
console.log('saved today_dark_full.png');

// Sign out cleanly
await page.evaluate(() => fetch('/api/auth/logout', { method: 'POST' }));
await browser.close();
console.log('ALL LIVE SCREENSHOTS CAPTURED OK');
