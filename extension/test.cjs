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
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--enable-unsafe-swiftshader']
    });
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 15000 });
    const extensionId = new URL(worker.url()).host;
    const page = context.pages()[0] || await context.newPage();
    const fixture = fs.readFileSync(path.join(extension, 'test-fixture.html'), 'utf8');
    const host = process.env.TEST_NINJA_HOST || 'example.rmmservice.com';
    await page.route(`https://${host}/**`, route => route.fulfill({ contentType: 'text/html', body: fixture }));
    await page.goto(`https://${host}/#/deviceSearch`);
    const tabId = await worker.evaluate(async host => (await chrome.tabs.query({ url: `https://${host}/*` }))[0].id, host);
    await worker.evaluate(id => chrome.scripting.executeScript({ target: { tabId: id }, files: ['runner.js'] }), tabId);
    const send = (type, preview = true, multiplier = 0) => worker.evaluate(({ id, type, preview, multiplier }) => chrome.tabs.sendMessage(id, { source: 'friend-patch', type, preview, multiplier }), { id: tabId, type, preview, multiplier });
    assert.deepEqual(await send('start'), { ok: true });
    let state;
    for (let i = 0; i < 200; i++) {
      state = await send('status');
      if (!state.running) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(state.running, false, 'The workflow should finish');
    assert.ok(state.lines.includes('All three passes finished.'), state.lines.join('\n'));
    assert.ok(state.report.some(row => row.status === 'preview'));
    assert.ok(state.report.some(row => row.status === 'preview failed'));
    assert.equal(await page.evaluate(() => window.approvals + window.applies), 0, 'Preview must not submit actions');
    assert.equal(await page.locator('#filters button').count(), 0, 'Final pass removes patch filters');
    const popup = await context.newPage();
    await popup.addInitScript(() => {
      window.__messages = [];
      chrome.tabs.query = async () => [{ id: 1 }];
      chrome.scripting.executeScript = async () => [];
      chrome.tabs.sendMessage = async (id, message) => {
        window.__messages.push(message);
        return message.type === 'status' ? { running: false, stopping: false, outcome: 'Ready', lines: [], report: [], companies: [] } : { ok: true };
      };
    });
    const shaderErrors = [];
    popup.on('console', message => {
      if (message.type() === 'error' && message.text().includes('Shader Error')) shaderErrors.push(message.text());
    });
    await popup.emulateMedia({ reducedMotion: 'no-preference' });
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    assert.equal(await popup.getByLabel('Preview only').count(), 0);
    assert.equal(await popup.getByRole('button', { name: 'Report' }).isEnabled(), true);
    await popup.getByRole('button', { name: 'Start' }).click();
    await popup.waitForFunction(() => window.__messages.some(message => message.type === 'start'));
    assert.equal(await popup.evaluate(() => window.__messages.find(message => message.type === 'start').preview), false);
    const canvas = popup.locator('.eye[data-renderer="webgl"] canvas');
    await canvas.waitFor();
    const frame = await canvas.screenshot();
    await popup.waitForTimeout(180);
    assert.ok(!frame.equals(await canvas.screenshot()), 'Fire should animate without pointer movement');
    assert.deepEqual(shaderErrors, [], 'The flame shader should compile');

    await popup.emulateMedia({ reducedMotion: 'reduce' });
    const fallback = popup.locator('.eye img');
    await fallback.waitFor();
    assert.equal(await popup.locator('.eye canvas').isVisible(), false);
    assert.ok(await fallback.evaluate(img => img.naturalWidth > 0), 'Reduced motion should show the artwork');
    await popup.emulateMedia({ reducedMotion: 'no-preference' });
    await canvas.waitFor();
    await page.reload();
    await worker.evaluate(id => chrome.scripting.executeScript({ target: { tabId: id }, files: ['runner.js'] }), tabId);
    assert.deepEqual(await send('start', false), { ok: true });
    for (let i = 0; i < 200; i++) {
      state = await send('status');
      if (!state.running) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(state.running, false, 'The apply workflow should finish');
    assert.ok(state.lines.includes('All three passes finished.'), state.lines.join('\n'));
    assert.equal(await page.evaluate(() => window.approvals), 1, 'Pending patch should be approved once');
    assert.equal(await page.evaluate(() => window.applies), 1, 'Failed patch should be applied once');
    assert.ok(state.report.some(row => row.status === 'approved'));
    assert.ok(state.report.some(row => row.status === 'approve and apply now requested'));
    await page.reload();
    await page.evaluate(() => { window.mismatch = true; });
    await worker.evaluate(id => chrome.scripting.executeScript({ target: { tabId: id }, files: ['runner.js'] }), tabId);
    assert.deepEqual(await send('start', false), { ok: true });
    for (let i = 0; i < 200; i++) {
      state = await send('status');
      if (!state.running) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(state.running, false, 'The mismatch workflow should finish');
    assert.equal(await page.evaluate(() => window.applies), 0, 'A mismatched confirmation must never be applied');
    assert.ok(state.report.some(row => row.status === 'skipped: dialog mismatch'), state.lines.join('\n'));
    await page.reload();
    await worker.evaluate(id => chrome.scripting.executeScript({ target: { tabId: id }, files: ['runner.js'] }), tabId);
    assert.deepEqual(await send('start', false, 100), { ok: true });
    await send('stop');
    for (let i = 0; i < 50; i++) {
      state = await send('status');
      if (!state.running) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(state.running, false, 'Stop should finish the run');
    assert.equal(await page.evaluate(() => window.approvals + window.applies), 0, 'Stopped run must not submit actions');
    console.log(`Edge extension preview and approval workflows passed on simulated ${host}.`);
  } finally {
    if (context) await context.close();
    const resolved = fs.realpathSync(profile);
    if (path.dirname(resolved).toLowerCase() !== fs.realpathSync(os.tmpdir()).toLowerCase() || !path.basename(resolved).startsWith('friend-edge-test-')) throw new Error('Unexpected test profile path');
    fs.rmSync(resolved, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
