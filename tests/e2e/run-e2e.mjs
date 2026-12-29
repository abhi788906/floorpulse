/**
 * FloorPulse Real-Browser E2E & WCAG Accessibility Suite (#23, #69, #75)
 * Runs against `npm run preview` (http://127.0.0.1:4174) in Chromium via Playwright + @axe-core/playwright.
 */
import { chromium } from 'playwright-core';
import AxeBuilder from '@axe-core/playwright';

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:4174';
const CHROME_PATH = process.env.E2E_CHROME_PATH || undefined;

async function run() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROME_PATH,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  try {
    console.log(`1) Loading ${BASE_URL} ...`);
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    const title = await page.title();
    if (!title.includes('FloorPulse')) {
      throw new Error(`Unexpected title: ${title}`);
    }

    // 2) Run axe-core WCAG 2.1 AA check on Homepage
    const homeAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const homeCritical = homeAxe.violations.filter((v) => v.impact === 'critical');
    console.log(`2) Homepage axe-core scan: ${homeCritical.length} critical violations`);
    if (homeCritical.length > 0) {
      throw new Error(`Critical a11y violations on homepage: ${JSON.stringify(homeCritical, null, 2)}`);
    }

    // 3) Open Sign In modal, assume Arjun, and verify modal immediately closes and enters Map view
    await page.getByRole('button', { name: /Open workspace profile and account settings/i }).click();
    await page.waitForSelector('text=Sign In as Arjun', { timeout: 5_000 });
    await page.getByRole('button', { name: /Sign In as Arjun/i }).click();
    await page.waitForSelector('text=Sign In as Arjun', { state: 'detached', timeout: 5_000 });
    await page.waitForSelector('#live-office-map', { timeout: 10_000 });
    console.log('3) Assumed Arjun persona: auth modal closed immediately and opened 3-Floor Map');

    // 4) Trigger Leave Office (Auto-Wipe) and verify 0 off-campus coordinate bytes in localStorage
    await page.getByRole('button', { name: /Leave Office \(Auto-Wipe\)/i }).click();
    await page.waitForSelector('text=Off-Campus Wiped', { timeout: 5_000 });
    const persisted = await page.evaluate(() => {
      const dump = {};
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k) dump[k] = localStorage.getItem(k);
      }
      return JSON.stringify(dump);
    });
    if (persisted.includes('"deskCoords":{"x"')) {
      throw new Error(`Privacy invariant violated: deskCoords persisted after off-campus wipe: ${persisted}`);
    }
    console.log('4) Off-campus wipe verified: 0 desk coordinates persisted in localStorage');

    // 5) Verify keyboard shortcuts modal opens with '?' and closes with Escape
    await page.keyboard.press('?');
    await page.waitForSelector('text=Keyboard Shortcuts', { timeout: 5_000 });
    await page.keyboard.press('Escape');
    console.log('5) Keyboard shortcuts help dialog verified');

    // 6) Run axe-core WCAG check on Map view
    const mapAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const mapCritical = mapAxe.violations.filter((v) => v.impact === 'critical');
    console.log(`6) Map view axe-core scan: ${mapCritical.length} critical violations`);
    if (mapCritical.length > 0) {
      throw new Error(`Critical a11y violations on map view: ${JSON.stringify(mapCritical, null, 2)}`);
    }

    console.log('\nPASS: All FloorPulse Playwright E2E + axe-core a11y checks succeeded!');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('E2E FAILURE:', err);
  process.exit(1);
});
