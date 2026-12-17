// Run with Playwright installed: node extension/test.cjs
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const assert = require('node:assert/strict');

(async () => {
  const extension = __dirname;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'friend-edge-test-'));
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      executablePath: process.env.EDGE_EXE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      headless: false,
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`]
    });
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 15000 });
    const extensionId = new URL(worker.url()).host;
    const page = context.pages()[0] || await context.newPage();
    await page.route('https://example.rmmservice.com/**', route => route.fulfill({
      contentType: 'text/html', body: `<body>1 Results<table><tr data-table-row-id="1" id="device-search-table-1"><td data-test-column-id="name">Test device</td><td data-test-column-id="clientName">Example org</td><td><button aria-label="OS patches">OS</button></td></tr></table></body>`
    }));
    await page.goto('https://example.rmmservice.com/#/deviceSearch');
    const source = fs.readFileSync(path.join(extension, 'popup.js'), 'utf8');
    const inspector = source.slice(source.indexOf('function inspectDevices()'), source.indexOf('scan.addEventListener'));
    const preview = await page.evaluate(`(${inspector})()`);
    assert.equal(preview.devices[0].device, 'Test device');
    assert.equal(preview.devices[0].organization, 'Example org');
    assert.equal(preview.devices[0].osPatches, true);
    await page.locator('[data-test-column-id="clientName"]').evaluate(el => el.remove());
    await assert.rejects(page.evaluate(`(${inspector})()`), /Organization column/);
    await page.goto('https://example.rmmservice.com/#/other');
    await assert.rejects(page.evaluate(`(${inspector})()`), /Open a NinjaOne Devices page/);
    const popup = await context.newPage();
    await popup.addInitScript(result => {
      chrome.tabs.query = async () => [{ id: 1 }];
      chrome.scripting.executeScript = async () => [{ result }];
    }, preview);
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await popup.getByRole('button', { name: 'Preview this page' }).click();
    await popup.getByText('Previewed 1 device(s) on this page.').waitFor();
    assert.equal(await popup.getByText('Test device').count(), 1);
    assert.equal(await popup.getByRole('button', { name: 'Download report' }).isEnabled(), true);
    const downloaded = popup.waitForEvent('download');
    await popup.getByRole('button', { name: 'Download report' }).click();
    assert.match((await downloaded).suggestedFilename(), /^friend-patch-preview-\d+\.json$/);
    console.log('Edge extension preview passed.');
  } finally {
    if (context) await context.close();
    const resolved = fs.realpathSync(profile);
    if (path.dirname(resolved).toLowerCase() !== fs.realpathSync(os.tmpdir()).toLowerCase() || !path.basename(resolved).startsWith('friend-edge-test-')) throw new Error('Unexpected test profile path');
    fs.rmSync(resolved, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
