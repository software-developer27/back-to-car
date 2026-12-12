// Starts Chromium for the optional browser scripts (icons, screenshots).
// Uses Playwright's own Chromium if installed (`npx playwright install chromium`), else a local Chrome.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean);

export async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch (e) {
    const path = CHROME_PATHS.find((p) => existsSync(p));
    if (!path) {
      console.error('No browser found. Run: npx playwright install chromium');
      throw e;
    }
    return chromium.launch({ executablePath: path });
  }
}

export async function launchPersistent(dir) {
  try {
    return await chromium.launchPersistentContext(dir);
  } catch (e) {
    const path = CHROME_PATHS.find((p) => existsSync(p));
    if (!path) throw e;
    return chromium.launchPersistentContext(dir, { executablePath: path });
  }
}
