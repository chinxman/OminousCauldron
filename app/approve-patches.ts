import { parseArgs } from "node:util";
import assert from "node:assert/strict";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { killDriverService } from "./keep-edge-open.cjs";
import { By, Key } from "selenium-webdriver";
import { Driver, Options, ServiceBuilder } from "selenium-webdriver/edge.js";

class PatchDialogMismatch extends Error {}

const { values } = parseArgs({ options: {
  unfiltered: { type: "boolean", default: false },
  here: { type: "boolean", default: false },
  apply: { type: "boolean", default: false },
  company: { type: "string" },
  patches: { type: "string", default: "both" },
  devices: { type: "string" },
  delay: { type: "string" },
  "delay-multiplier": { type: "string" },
  port: { type: "string", default: "9222" }, help: { type: "boolean" },
  "self-test": { type: "boolean" },
} });
class DeviceRowMissing extends Error {}

if (values["self-test"]) {
  const kbDialog = 'You are about to approve and apply patch 2026-11 Security Update (KB5132061) (26200.9974) for policies.';
  assert.ok(matchesPatchDialog('2026-11 Security Update  (26200.9974)', kbDialog, 'OS'));
  assert.ok(!matchesPatchDialog('2026-11 Security Update (26200.9975)', kbDialog, 'OS'));
  assert.ok(!matchesPatchDialog('2026-11 Security Update (KB9999999) (26200.9974)', kbDialog, 'OS'));
  assert.equal(getActionDelay(), 0);
  assert.equal(getActionDelay('500'), 500);
  assert.equal(getActionDelay(undefined, '2'), 200);
  assert.equal(getActionDelay('250', '3'), 750);
  assert.equal(getActionDelay('250', '0'), 0);
  assert.throws(() => getActionDelay('-1'), /delay/);
  assert.throws(() => getActionDelay('100', 'fast'), /delay-multiplier/);
  assert.throws(() => getActionDelay('1000000000', '3'), /Combined action delay/);
  assert.equal(menuMissedBeforeKeypress('Error: Missing control: approval'), true);
  assert.equal(menuMissedBeforeKeypress('Error: Connection lost after sending keys'), false);
  const page = { url: "https://example.test/#/deviceSearch", filters: "OS Patches:Manual", kinds: ["OS"] as PatchKind[], total: "1",
    rows: [{ id: "device-search-table-1", name: "Device", company: "Example", pending: { OS: true, Software: true } }] };
  assert.doesNotThrow(() => validatePage(page));
  assert.doesNotThrow(() => validatePage({ ...page, kinds: ["Software"] }));
  assert.doesNotThrow(() => validatePage({ ...page, kinds: ["OS", "Software"] }));
  assert.doesNotThrow(() => validatePage({ ...page, rows: [{ ...page.rows[0], company: 'Another company' }] }));
  assert.deepEqual(manualKinds({ OS: 'OS Patches:Manual', Software: 'Software Patches:Manual' }), ['OS', 'Software']);
  assert.deepEqual(manualKinds({ OS: 'OS Patches:Manual', Software: 'Software Patches:Rejected' }), ['OS']);
  assert.deepEqual(manualKinds({ OS: '', Software: 'Software Patches:Manual' }), ['Software']);
  assert.deepEqual(patchKinds({ OS: '', Software: '' }, true), ['OS', 'Software']);
  assert.deepEqual(patchKinds({ OS: '', Software: '' }, false), []);
  assert.doesNotThrow(() => validatePage({ ...page, total: "2" }));
  assert.doesNotThrow(() => validatePage({ ...page, total: undefined }));
  assert.throws(() => validatePage({ ...page, kinds: [] }), /Manual/);
  assert.throws(() => validatePage({ ...page, url: "https://example.test/login" }), /Devices/);
  const osFinished = { ...page.rows[0], pending: { OS: false, Software: true } };
  assert.throws(() => patchTypeFinished(undefined, page.rows[0], 'OS'), DeviceRowMissing);
  assert.equal(patchTypeFinished(osFinished, page.rows[0], 'OS'), true);
  assert.equal(patchTypeFinished(osFinished, page.rows[0], 'Software'), false);
  assert.equal(patchTypeFinished(page.rows[0], page.rows[0], 'OS'), false);
  assert.throws(() => patchTypeFinished({ ...osFinished, company: 'Changed' }, page.rows[0], 'OS'), /scope/);
  // Both lists use the same parser, including empty and missing lists.
  for (const kind of ["OS", "Software"] as PatchKind[]) {
    for (const phase of ['Pending', 'Failed'] as const) {
      for (const count of [1, 0]) {
        const listId = `${phase.toLowerCase()}-${kind.toLowerCase()}-patches-portal`;
        const dialog = { id: 'patch-dialog', innerText: `${phase} ${kind === 'OS' ? 'OS' : 'software'} patches (${count})`,
          getClientRects: () => [{}],
          querySelector: (selector: string) => selector.startsWith('ul[id$=') ? {} : selector === `#${listId}` && count ? {
            querySelectorAll: () => [{ textContent: `${phase} patch` }],
          } : null };
        Object.assign(globalThis, { document: { querySelectorAll: () => [dialog] }, CSS: { escape: (s: string) => s } });
        const result = inspectPopover(kind, phase)!;
        assert.equal(result.count, count);
        assert.deepEqual(result.titles, count ? [`${phase} patch`] : []);
        assert.equal(result.selector, `#patch-dialog #${listId}`);
      }
    }
  }
  Object.assign(globalThis, { location: { href: 'https://example.test/#/deviceSearch' }, document: {
    body: { innerText: '1 - 150 of 326' }, querySelectorAll: () => [],
    querySelector: () => null, getElementById: () => null,
  } });
  const paginated = inspectPage();
  assert.equal(paginated.total, '326');
  assert.equal(paginated.rangeStart, 1);
  assert.equal(paginated.rangeEnd, 150);
  assert.equal(pageLoaded({ ...paginated, rows: Array(150).fill(page.rows[0]) }), true);
  assert.equal(pageLoaded({ ...paginated, rangeStart: 301, rangeEnd: 326, rows: Array(26).fill(page.rows[0]) }), true);
  assert.equal(pageLoaded({ ...paginated, rows: Array(149).fill(page.rows[0]) }), true);
  // WebDriver represents undefined browser properties as null.
  assert.equal(pageLoaded({ total: '12', rangeStart: null, rangeEnd: null, rows: Array(12).fill(page.rows[0]) }), true);
  assert.equal(pageLoaded({ total: null, rows: [] }), false);
  console.log("Device scope, pending/failed lists, and page readiness checks passed.");
  process.exit(0);
}
if (values.help) {
  console.log('bun approve-patches.ts [--company "Company name"] [--patches both|os|software] [--here] [--unfiltered] [--apply] [--delay 100] [--delay-multiplier 2] [--port 9222]');
  console.log("Selects the requested company (or keeps the current selection) and sets both patch filters to Manual. Default: preview only.");
  console.log("--delay: base milliseconds per browser action (100 when only a multiplier is supplied).");
  console.log("--delay-multiplier: scales the base delay. Use 0 for the fastest run. A standalone --delay still applies directly.");
  console.log('--unfiltered: remove both patch filters and check OS pending, OS failed, software pending, software failed on each device.');
  console.log('--here: start on the open Devices list and current results page; keep the current company unless --company is supplied.');
  console.log('--devices: optional comma-separated exact device names to limit a recovery run.');
  process.exit(0);
}
if (!/^\d+$/.test(values.port!) || +values.port! < 1 || +values.port! > 65535) throw Error("Invalid port");
if (!['both', 'os', 'software'].includes(values.patches!)) throw Error('--patches must be both, os, or software.');
const actionDelayMs = getActionDelay(values.delay, values["delay-multiplier"]);
function parseDelay(input: string, option: string) {
  if (!/^\d+$/.test(input) || !Number.isSafeInteger(Number(input))) throw Error(`${option} must be a non-negative integer.`);
  return Number(input);
}
function getActionDelay(base?: string, multiplier = base === undefined ? '0' : '1') {
  const delayMs = parseDelay(base ?? '100', '--delay') * parseDelay(multiplier, '--delay-multiplier');
  if (delayMs > 2_147_483_647) throw Error('Combined action delay exceeds the timer limit.');
  return delayMs;
}

// Attach to the signed-in Edge instance; never launch or close its browser.
const driverPath = process.env.FRIEND_DRIVER_PATH_BASE64
  ? Buffer.from(process.env.FRIEND_DRIVER_PATH_BASE64, 'base64').toString('utf8')
  : process.env.EDGE_DRIVER_PATH;
const service = new ServiceBuilder(driverPath).setStdio('ignore').build();
let driver: Driver | undefined;
let stopping = false;
const stopController = new AbortController();
let pacingTimeMs = 0;
function requestStop() {
  if (stopping) return;
  stopping = true;
  stopController.abort();
  void killDriverService.call(service).catch(() => {});
  console.log('\nStopping automation; leaving Edge and the page open...');
}
process.on('SIGINT', requestStop);
process.on('SIGTERM', requestStop);
const stopTimer = setInterval(async () => {
  if (process.env.FRIEND_STOP && await Bun.file(process.env.FRIEND_STOP).exists()) requestStop();
}, 200);
stopTimer.unref();
async function paceAction() {
  if (stopping) throw Error('Stopped by user.');
  if (!actionDelayMs) return;
  const started = performance.now();
  try {
    await sleep(actionDelayMs, undefined, { signal: stopController.signal });
  } finally {
    pacingTimeMs += performance.now() - started;
  }
}
async function read<T>(fn: (...args: any[]) => T, ...args: any[]): Promise<T> {
  if (stopping) throw Error('Stopped by user.');
  return driver!.executeAsyncScript(`
    const done = arguments[arguments.length - 1];
    Promise.resolve().then(() => (${fn.toString()})(...arguments[0]))
      .then(value => done({ value }), error => done({ error: String(error) }));
  `, args).then((result: any) => {
    if (result.error) throw Error(result.error);
    return result.value;
  });
}
async function press(key: string, target?: Awaited<ReturnType<typeof uid>>) {
  if (stopping) throw Error('Stopped by user.');
  if (target) {
    // Lookup/focus failures occur before any key is sent, so menus may be reopened.
    await driver!.executeScript('if (!arguments[0].isConnected) throw Error("Missing control: detached menu"); arguments[0].focus(); if (document.activeElement !== arguments[0]) throw Error("Missing control: menu focus");', target).catch(error => { throw Error(`Missing control: ${String(error)}`); });
  }
  if (stopping) throw Error('Stopped by user.');
  await driver!.actions().sendKeys(({ Enter: Key.ENTER, Escape: Key.ESCAPE, ArrowRight: Key.ARROW_RIGHT } as Record<string, string>)[key]).perform();
}
async function waitFor<T>(fn: () => Promise<T>, description: string): Promise<NonNullable<T>> {
  // Time spent pacing actions should not use up the page readiness budget.
  const deadline = performance.now() - pacingTimeMs + 20000;
  while (performance.now() - pacingTimeMs < deadline) {
    if (stopping) throw Error('Stopped by user.');
    const result = await fn();
    if (result) return result as NonNullable<T>;
  }
  throw Error(`Timed out waiting for ${description}`);
}
async function uid(selector: string) {
  if (stopping) throw Error('Stopped by user.');
  const elements = await driver!.findElements(By.css(selector));
  if (!elements.length) throw Error(`Missing control: ${selector}`);
  return elements[0];
}
async function settled(selector: string, allowMissing = false) {
  await read(selector => {
    const e = document.querySelector(selector);
    if (e && !e.closest('[data-radix-popper-content-wrapper]')) e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    return true;
  }, selector);
  const result = await waitFor(() => read(async selector => {
      const e = document.querySelector(selector);
      if (!e) return "missing";
      if (e.getAttribute('aria-disabled') === 'true' || e.matches(':disabled') || e.getAnimations({ subtree: true }).some(a => a.playState === 'running')) return "";
      const r = e.getBoundingClientRect();
      // Wait for a browser render, not a fixed number of milliseconds.
      // Background or occluded Edge windows can throttle animation frames.
      await new Promise<void>(resolve => {
        const timeout = setTimeout(resolve, 250);
        requestAnimationFrame(() => { clearTimeout(timeout); resolve(); });
      });
      const next = e.getBoundingClientRect();
      if (r.x !== next.x || r.y !== next.y || r.width !== next.width || r.height !== next.height) return '';
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!hit || !e.contains(hit)) return "";
      return r.width && r.height ? 'ready' : '';
    }, selector).then(result => result === 'missing' && !allowMissing ? '' : result), `control to become ready: ${selector}`);
  return result !== "missing";
}
async function click(selector: string, allowMissing = false) {
  await paceAction();
  if (!await settled(selector, allowMissing)) return false;
  await read(() => {
    if (location.hash !== '#/deviceSearch') throw Error('Devices list changed; stopped before clicking.');
    return true;
  });
  const keyboard = await read(selector => !!document.querySelector(selector)?.closest('[data-radix-popper-content-wrapper]'), selector);
  const target = await uid(selector);
  if (keyboard) await press('Enter', target);
  else {
    if (stopping) throw Error('Stopped by user.');
    await target.click();
  }
  return true;
}
async function activate(selector: string, allowMissing = false) {
  return read((selector, allowMissing) => {
    const item = [...document.querySelectorAll<HTMLElement>(selector)].find(e =>
      e.getClientRects().length && e.getAttribute('aria-disabled') !== 'true' && !e.matches(':disabled'));
    if (!item) {
      if (allowMissing) return false;
      throw Error(`Missing control: ${selector}`);
    }
    item.click();
    return true;
  }, selector, allowMissing);
}
async function dismiss() {
  if (!await read(() => [...document.querySelectorAll('[data-radix-popper-content-wrapper]')].some(e => e.getClientRects().length > 0))) return;
  for (let i = 0; i < 3; i++) {
    await paceAction();
    await press('Escape');
  }
  await waitFor(() => read(() => ![...document.querySelectorAll('[data-radix-popper-content-wrapper]')]
    .some(e => e.getClientRects().length > 0)), "menus to close");
}

type PatchKind = "OS" | "Software";
type Row = { id: string; name: string; company: string; pending: Record<PatchKind, boolean> };
function patchTypeFinished(current: Row | undefined, expected: Row, kind: PatchKind) {
  if (!current) throw new DeviceRowMissing("Device left the current results.");
  if (current.id !== expected.id || current.name !== expected.name || current.company !== expected.company) {
    throw Error(`Device scope changed for ${expected.id}: expected ${expected.company} / ${expected.name}, found ${current.company} / ${current.name}; stopped.`);
  }
  return !current.pending[kind];
}
function menuMissedBeforeKeypress(error: unknown) {
  return /Missing control:/i.test(String(error));
}
function manualKinds(filters: Record<PatchKind, string>): PatchKind[] {
  return (["OS", "Software"] as PatchKind[]).filter(kind => filters[kind].replace(/\s/g, '') === `${kind}Patches:Manual`);
}
function inspectPage() {
  const text = document.body.innerText;
  const range = text.match(/([\d,]+)\s*[-–]\s*([\d,]+)\s+of\s+([\d,]+)/i);
  const rows = [...document.querySelectorAll<HTMLTableRowElement>('tr[data-table-row-id]')].map(r => ({
    id: r.id, name: r.querySelector('[data-test-column-id="name"]')?.textContent?.trim() ?? "",
    company: r.querySelector('[data-test-column-id="clientName"]')?.textContent?.trim() ?? "",
    pending: { OS: !!r.querySelector('button[aria-label="OS patches"]'), Software: !!r.querySelector('button[aria-label="Software patches"]') },
  }));
  return { url: location.href, filters: document.querySelector('[aria-label="Filters"]')?.textContent ?? "",
    patchFilters: { OS: document.getElementById('OS Patches-dropdown-button')?.textContent ?? '',
      Software: document.getElementById('Software Patches-dropdown-button')?.textContent ?? '' },
    total: text.match(/([\d,]+) Results?\b/)?.[1] ?? range?.[3],
    rangeStart: range ? Number(range[1].replaceAll(',', '')) : undefined,
    rangeEnd: range ? Number(range[2].replaceAll(',', '')) : undefined, rows };
}
function pageLoaded(page: { total: string | null | undefined; rangeStart?: number | null; rangeEnd?: number | null; rows: Row[] }) {
  // Rendered rows are enough; table totals can lag behind filter changes.
  return page.rows.length > 0 || page.total === '0';
}
function validatePage(page: { url: string; filters: string; kinds: PatchKind[]; total: string | null | undefined; rangeStart?: number | null; rangeEnd?: number | null; rows: Row[] }) {
  if (!page.url.includes("#/deviceSearch")) throw Error("Open the Devices search page in Edge first.");
  if (!page.kinds.length) throw Error("Select OS Patches: Manual and/or Software Patches: Manual first.");
  if (!pageLoaded(page)) {
    throw Error("Not all rows on the current page are loaded.");
  }
  if (page.rows.some(r => !r.company)) throw Error("Show the Organization column in the Devices table so every patch can be reported.");
  if (page.rows.some(r => !/^device-search-table-\d+$/.test(r.id))) throw Error("Unexpected device row identifiers.");
}
function patchKinds(filters: Record<PatchKind, string>, unfiltered: boolean): PatchKind[] {
  return unfiltered ? ['OS', 'Software'] : manualKinds(filters);
}
async function readPage() {
  const page = await read(inspectPage);
  if (values.unfiltered && Object.values(page.patchFilters).some(Boolean)) throw Error('Patch filters reappeared during the unfiltered check.');
  return { ...page, kinds: patchKinds(page.patchFilters, values.unfiltered!) };
}
function inspectPopover(kind: PatchKind, phase: "Pending" | "Failed" = "Pending") {
    const listId = `${phase.toLowerCase()}-${kind.toLowerCase()}-patches-portal`;
    const dialog = [...document.querySelectorAll<HTMLElement>('[data-radix-popper-content-wrapper] [role="dialog"]')]
      .find(e => e.getClientRects().length > 0 && e.querySelector(`ul[id$="-${kind.toLowerCase()}-patches-portal"]`));
    if (!dialog) return null;
    const pending = dialog.querySelector(`#${listId}`);
    return { selector: `#${CSS.escape(dialog.id)} #${listId}`,
      titles: [...(pending?.querySelectorAll('li p') ?? [])].map(e => e.textContent?.trim() ?? ""),
      count: pending ? Number(dialog.innerText.match(new RegExp(`${phase} (?:OS|software) patches \\((\\d+)\\)`))?.[1] ?? -1) : 0 };
}
async function popover(kind: PatchKind, phase: "Pending" | "Failed" = "Pending") {
  return read(inspectPopover, kind, phase);
}
async function openPatches(row: Row, kind: PatchKind, phase: "Pending" | "Failed" = "Pending") {
  await dismiss();
  // Health cells render on demand; scroll the row into view before reading them.
  await paceAction();
  await waitFor(() => read(id => {
    const row = document.getElementById(id);
    if (!row) return true; // Recheck the filtered table before using this row.
    row.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const health = row?.querySelector<HTMLElement>('[data-test-column-id="activities"]');
    return health && (health.innerText.trim() === '-' || !!health.querySelector('.status-icons'));
  }, row.id), `health details for ${row.name}`);
  const page = await readPage();
  validatePage(page);
  if (!page.kinds.includes(kind)) throw Error(`${kind} Patches: Manual filter changed; stopped.`);
  const current = page.rows.find(r => r.id === row.id);
  if (patchTypeFinished(current, row, kind)) return null;
  try {
    if (!await click(`#${row.id} button[aria-label="${kind} patches"]`, true)) {
      const latest = await readPage();
      validatePage(latest);
      const found = latest.rows.find(r => r.id === row.id);
      if (patchTypeFinished(found, row, kind)) return null;
      throw Error(`Device row changed: ${row.name}`);
    }
  } catch (error) {
    const latest = await readPage();
    validatePage(latest);
    const found = latest.rows.find(r => r.id === row.id);
    if (patchTypeFinished(found, row, kind)) return null;
    throw error;
  }
  const result = await waitFor(async () => {
    const p = await popover(kind, phase);
    if (p && p.count >= 0 && p.count === p.titles.length) return { patches: p };
    // The last approval can remove the icon after it was clicked, before a
    // popup mounts. Watch the row as well instead of waiting for that popup.
    const latest = await readPage();
    validatePage(latest);
    if (patchTypeFinished(latest.rows.find(r => r.id === row.id), row, kind)) return { patches: null };
    return null;
  }, `pending ${kind} patch list`);
  return result.patches;
}
async function prepareApproval(selector: string) {
  const action = '[role="menuitem"][data-test-action-name="Approve for this device"]';
  return waitFor(async () => {
    const state = await read(action => {
      const item = document.querySelector(action);
      const parent = [...document.querySelectorAll<HTMLElement>('[role="menuitem"][aria-haspopup="menu"]')]
        .find(e => e.getClientRects().length && e.innerText.trim() === 'Approve');
      return { ready: !!item && item.getAttribute('aria-disabled') !== 'true' && item.getClientRects().length > 0,
        parent: parent ? '#' + CSS.escape(parent.id) : null };
    }, action);
    if (state.ready) return action;
    try {
      if (state.parent) {
        await paceAction();
        await press('ArrowRight', await uid(state.parent));
      } else {
        // Opening a menu is safe to repeat; the approval itself is never retried.
        await click(`${selector} li:first-child button[aria-label="Actions"]`);
      }
    } catch (error) {
      if (!menuMissedBeforeKeypress(error) && !/cannot receive keyboard focus|not attached|detached|stale\/invalid|Selector .*not found|Missing control/i.test(String(error))) throw error;
    }
    return null;
  }, 'Approve for this device menu');
}

async function control(selector: string, text: string, optional = false) {
  const find = () => read((selector, text) => {
    let e = [...document.querySelectorAll<HTMLElement>(selector)].find(e => e.getClientRects().length &&
      (e.textContent?.trim() === text || e.getAttribute('aria-label') === text));
    if (!e) return null;
    const parts: string[] = [];
    while (e) {
      if (e.id) { parts.unshift('#' + CSS.escape(e.id)); break; }
      const siblings = e.parentElement ? [...e.parentElement.children].filter(s => s.tagName === e!.tagName) : [e];
      parts.unshift(`${e.tagName.toLowerCase()}:nth-of-type(${siblings.indexOf(e) + 1})`);
      e = e.parentElement!;
    }
    return parts.join(' > ');
  }, selector, text);
  return optional ? find() : waitFor(find, text);
}
async function fill(selector: string, value: string) {
  await paceAction();
  await waitFor(() => read(selector => {
    const e = document.querySelector(selector);
    return e && e.getClientRects().length > 0 && !e.matches(':disabled');
  }, selector), 'input to become ready');
  const input = await uid(selector);
  await input.clear();
  await paceAction();
  if (stopping) throw Error('Stopped by user.');
  await input.sendKeys(value);
}
function matchesPatchDialog(title: string, dialog: string, kind: PatchKind) {
  const normalize = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();
  const expected = normalize(title);
  const text = normalize(dialog);
  const name = expected.replace(/\s+\d+(?:\.\d+)+$/, '');
  if (name && text.includes(name)) return true;
  if (kind !== 'OS' || !/\(\d+(?:\.\d+)+\)$/.test(expected)) return false;
  const confirmed = text.match(/You are about to approve and apply patch (.+?) for policies\./)?.[1];
  return confirmed?.replace(/ \(KB\d+\)(?= \(\d+(?:\.\d+)+\)$)/, '') === expected;
}

async function applyFailed(row: Row, kind: PatchKind) {
  const requested = new Set<string>();
  while (true) {
    const patches = await openPatches(row, kind, 'Failed');
    if (!patches || !patches.count) return;
    const index = patches.titles.findIndex(title => !requested.has(title) && !applyRequests.has(JSON.stringify([row.company, row.id, kind, title])));
    if (index < 0) return;
    const title = patches.titles[index];
    const menuAction = '[role="menuitem"][data-test-action-name="Apply now"]';
    const menu = await waitFor(async () => {
      const ready = !actionDelayMs || await read(selector =>
        [...document.querySelectorAll<HTMLElement>(selector)].some(e =>
          e.getClientRects().length && e.getAttribute('aria-disabled') !== 'true' && !e.matches(':disabled')), menuAction);
      if (ready) {
        await paceAction();
        if (await activate(menuAction, true)) return 'ready';
      }
      try {
        const latest = await openPatches(row, kind, 'Failed');
        const position = latest?.titles.indexOf(title) ?? -1;
        if (!latest || position < 0) return 'gone';
        await click(`${latest.selector} li:nth-child(${position + 1}) button[aria-label="Actions"]`);
      } catch (error) {
        // Opening the menu does not submit an apply request; refetch replaced controls.
        if (!/Missing control:|stale element reference/i.test(String(error))) throw error;
      }
      return null;
    }, 'failed patch Apply now menu');
    if (menu === 'gone') { requested.add(title); continue; }

    const readDialog = () => read(() => document.querySelector<HTMLElement>('#dialog')?.innerText ?? '');
    const confirm = await waitFor(async () => {
      const dialog = await readDialog();
      if (!dialog.includes('Approve and apply patch?')) return null;
      if (!matchesPatchDialog(title, dialog, kind)) {
        const cancel = await control('#dialog button', 'Cancel');
        await click(cancel!);
        await waitFor(() => read(() => !document.querySelector<HTMLElement>('#dialog')?.innerText.includes('Approve and apply patch?')), 'mismatched dialog to close');
        const deferred = process.env.FRIEND_PASS_ATTEMPT === '3';
        report.push({ organization: row.company, device: row.name, kind, patch: title,
          dialog, status: deferred ? 'skipped: dialog mismatch' : 'retry: dialog mismatch' });
        if (!deferred) throw new PatchDialogMismatch('Apply now dialog refers to a different patch.');
        console.log(`Skipped for review: ${row.name} | ${kind} | ${title}`);
        return 'skipped';
      }
      if (values.apply && actionDelayMs) {
        await paceAction();
        if (await readDialog() !== dialog) return null;
      }
      return control('#dialog button', 'Approve and apply now');
    }, 'Approve and apply now confirmation');
    if (confirm === 'skipped') { requested.add(title); continue; }
    if (!values.apply) {
      await click((await control('#dialog button', 'Cancel'))!);
      report.push({ organization: row.company, device: row.name, kind, patch: title, status: 'preview failed', confirmationVerified: true });
      console.log(`Verified Apply now: ${row.company} | ${row.name} | ${kind} | ${title}`);
      requested.add(title);
      continue;
    }
    const attempt = { organization: row.company, device: row.name, kind, patch: title, status: 'apply now attempted; unverified', time: new Date().toISOString() };
    report.push(attempt);
    await activate(confirm);
    applyRequests.add(JSON.stringify([row.company, row.id, kind, title]));
    if (process.env.PATCH_RETRY_LEDGER) await Bun.write(process.env.PATCH_RETRY_LEDGER, JSON.stringify([...applyRequests]));
    await waitFor(() => read(() => !document.querySelector<HTMLElement>('#dialog')?.innerText.includes('Approve and apply patch?')), 'Apply now confirmation to close');
    attempt.status = 'approve and apply now requested';
    requested.add(title);
    console.log(`Apply now requested: ${row.company} | ${row.name} (${kind}) | ${title}`);
  }
}

async function configureFilters() {
  const sameCompany = values.company && await read(company => {
    const rows = [...document.querySelectorAll('tr[data-table-row-id] [data-test-column-id="clientName"]')];
    return rows.length > 0 && rows.every(e => e.textContent?.trim() === company);
  }, values.company);
  if (values.company && !sameCompany) {
    const reset = await control('[aria-label="Filters"] button', 'Reset filters', true);
    if (reset) {
      await click(reset);
      await waitFor(() => read(() => document.getElementById('Organization-dropdown-button')?.textContent?.trim() === 'Organization'), 'company filter to reset');
    }
    await click('#Organization-dropdown-button');
    const search = '[aria-label="Filters"] [role="combobox"] input';
    await fill(search, values.company);
    await waitFor(() => read(company => {
      const options = [...document.querySelectorAll('[role="option"]')];
      return options.length === 1 && options[0].textContent?.trim() === company;
    }, values.company), 'exact company search result');
    const company = await control('[role="option"]', values.company);
    await click(company!);
    await waitFor(() => read(() => document.getElementById('Organization-dropdown-button')?.textContent?.includes('Organization:')), 'company selection');
    // The organization picker supports multiple selections and stays open.
    if (await read(() => !!document.querySelector('[aria-label="Filters"] [role="combobox"] input'))) await click('#Organization-dropdown-button');
  }
  for (const kind of ['OS', 'Software'] as PatchKind[]) {
    const id = `${kind} Patches-dropdown-button`;
    if (values.unfiltered || (values.patches !== 'both' && values.patches !== kind.toLowerCase())) {
      const remove = `[id="${id}-remove-button"]`;
      if (await read(selector => !!document.querySelector(selector), remove)) await click(remove);
      continue;
    }
    if (await read(id => document.getElementById(id)?.textContent?.replace(/\s/g, '') === id.replace('-dropdown-button', '').replace(/\s/g, '') + ':Manual', id)) continue;
    const remove = `[id="${id}-remove-button"]`;
    if (await read(selector => !!document.querySelector(selector), remove)) await click(remove);
    const existing = await read(id => !!document.getElementById(id), id);
    if (!existing) {
      await click('#fs-more-device-filters button');
      await fill('input[placeholder="Type to filter options..."]', `${kind} Patches`);
      await click((await control('[role="option"]', `${kind} Patches`))!);
    }
    // Adding a filter opens its dialog automatically.
    if (existing) await click(`[id="${id}"]`);
    await waitFor(() => read(kind => document.querySelector('#dialog h1')?.textContent?.trim() === `Filter by: ${kind} Patches`, kind), 'patch filter dialog');
    await click('#dialog div[role="combobox"]');
    await click((await control('[role="option"]', 'Manual'))!);
    await click((await control('#dialog button', 'Apply'))!);
    await waitFor(() => read(id => document.getElementById(id)?.textContent?.replace(/\s/g, '') === id.replace('-dropdown-button', '').replace(/\s/g, '') + ':Manual', id), `${kind} Manual filter`);
  }
  return waitFor(async () => {
    const page = await readPage();
    if (!pageLoaded(page)) return null;
    if (values.company && page.rows.some(r => r.company !== values.company)) return null;
    return page;
  }, 'filtered devices to load');
}

const report: object[] = [];
const applyRequests = new Set<string>();
let companies: string[] = [];
let connected = false;
try {
  if (driverPath && !await Bun.file(driverPath).exists()) {
    throw Error('The Edge driver path could not be read by the app. Update the app and retry driver setup.');
  }
  if (process.env.PATCH_RETRY_LEDGER) {
    const saved = await Bun.file(process.env.PATCH_RETRY_LEDGER).json();
    if (!Array.isArray(saved) || saved.some(key => typeof key !== 'string')) throw Error('Invalid patch retry ledger.');
    for (const key of saved) applyRequests.add(key);
  }
  driver = await Driver.createSession(new Options().debuggerAddress(`127.0.0.1:${values.port}`), service);
  await driver.manage().setTimeouts({ script: 90000 });
  const scopeFile = process.env.FRIEND_SCOPE!;
  const prior = await Bun.file(scopeFile).exists() ? await Bun.file(scopeFile).json() : null;
  do {
    for (const handle of await driver.getAllWindowHandles()) {
      if (prior && handle !== prior.handle) continue;
      await driver.switchTo().window(handle);
      // URL lookup does not require a JavaScript execution context in each tab.
      const url = new URL(await driver.getCurrentUrl());
      if (url.origin !== process.env.NINJAONE_ORIGIN || url.hash !== '#/deviceSearch') continue;
      if (!prior) await Bun.write(scopeFile, JSON.stringify({ handle }));
      connected = true;
      break;
    }
    if (!connected && prior) throw Error('The selected Devices tab changed.');
    if (!connected) await Bun.sleep(750);
  } while (!connected && !stopping);
  if (!connected) throw Error('Stopped while waiting for the Devices tab.');
  const cancel = await control('#dialog button', 'Cancel', true);
  if (cancel) {
    await paceAction();
    await activate(cancel);
  }
  await dismiss();
  let page = await configureFilters();
  validatePage(page);
  while (!values.here && (page.rangeStart ?? 1) > 1) {
    const previousStart = page.rangeStart!;
    await click((await control('button', 'Previous page'))!);
    page = await waitFor(async () => {
      const loaded = await readPage();
      return pageLoaded(loaded) && (loaded.rangeStart ?? 1) < previousStart ? loaded : null;
    }, 'first device page');
  }
  const names = values.devices?.split(',').map(name => name.trim()).filter(Boolean);
  const processed = new Set<string>();
  while (true) {
  const devices = names ? page.rows.filter(row => names.includes(row.name)) : page.rows;
  const pageCompanies = [...new Set(devices.map(row => row.company))];
  companies = [...new Set([...companies, ...pageCompanies])];
  console.log(`${values.apply ? "APPROVE" : "PREVIEW"}: ${devices.length} devices in scope (${pageCompanies.join(', ')}).`);
  for (const row of devices) {
    if (processed.has(row.id)) continue;
    try {
      for (const kind of page.kinds) {
        let patches = await openPatches(row, kind);
        if (!patches) continue;
        console.log(`Checking ${row.name} (${kind})...`);
        if (!values.apply) {
          if (patches.count > 0) await prepareApproval(patches.selector);
          console.log(`${row.name}: ${patches.count} pending patch(es)`, patches.titles);
          report.push({ organization: row.company, device: row.name, kind, status: "preview", patches: patches.titles });
          await applyFailed(row, kind);
          continue;
        }
        const pendingKey = JSON.stringify(["pending approval deferred", row.company, row.id, kind, row.name]);
        while (!applyRequests.has(pendingKey) && patches && patches.count > 0) {
          const before = patches;
          const title = before.titles[0];
          const attempt = { organization: row.company, device: row.name, kind, patch: title, status: "not submitted", time: new Date().toISOString() };
          report.push(attempt);
          await waitFor(async () => {
            const action = await prepareApproval(before.selector);
            await paceAction();
            const currentPage = await readPage();
            validatePage(currentPage);
            if (!currentPage.kinds.includes(kind)) throw Error(`${kind} Patches: Manual filter changed; stopped.`);
            patchTypeFinished(currentPage.rows.find(r => r.id === row.id), row, kind);
            try {
              attempt.status = 'attempted; unverified';
              await activate(action);
              return true;
            } catch (error) {
              // These errors occur during lookup/focus, before any keys are sent.
              if (!menuMissedBeforeKeypress(error)) throw error;
              attempt.status = 'not submitted; menu changed';
              return false;
            }
          }, `approval control for ${row.name}: ${title}`);
          const targetCount = before.titles.filter(t => t === title).length;
          const timeoutLabel = `approval verification for ${row.name}: ${title}`;
          try {
            const verified = await waitFor(async () => {
              const menuOpen = await read(() => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
                .some(e => e.getClientRects().length && e.innerText.trim() === 'Approve for this device'));
              if (menuOpen) return null;
              const p = await openPatches(row, kind);
              if (!p || p.titles.filter(t => t === title).length < targetCount) return { patches: p };
              return null;
            }, timeoutLabel);
            patches = verified.patches;
          } catch (error) {
            if (stopping || !(error instanceof Error) || error.message !== `Timed out waiting for ${timeoutLabel}`) throw error;
            applyRequests.add(pendingKey);
            if (process.env.PATCH_RETRY_LEDGER) await Bun.write(process.env.PATCH_RETRY_LEDGER, JSON.stringify([...applyRequests]));
            console.log(`Skipped for review: ${row.name} | ${kind} | approval unverified for ${title}; remaining pending approvals for this device and type deferred`);
            attempt.status = 'attempted; unverified; remaining pending approvals for device and type deferred';
            break;
          }
          attempt.status = "approved";
          console.log(`Approved: ${row.company} | ${row.name} | ${kind} | ${title}`);
        }
        await applyFailed(row, kind);
      }
    } catch (error) {
      if (!(error instanceof DeviceRowMissing)) throw error;
      report.push({ organization: row.company, device: row.name, status: "device left results; remaining checks deferred" });
      console.log(`Device left results: ${row.company} | ${row.name}; remaining checks deferred.`);
    }
    // Each failed patch is submitted once; installation can continue after this run.
    processed.add(row.id);
  }
  await dismiss();
  const next = await control('button', 'Next page', true);
  if (!next || !await read(selector => {
    const e = document.querySelector(selector);
    return e && !e.matches(':disabled') && e.getAttribute('aria-disabled') !== 'true';
  }, next)) break;
  const previousIds = page.rows.map(row => row.id).join(',');
  await click(next);
  page = await waitFor(async () => {
    const loaded = await readPage();
    return pageLoaded(loaded) && loaded.rows.map(row => row.id).join(',') !== previousIds ? loaded : null;
  }, 'next device page');
  validatePage(page);
  }
} catch (error) {
  report.push({ status: "stopped", error: String(error) });
  if (/no such execution context|execution context was destroyed/i.test(String(error))) {
    console.error('The Devices page changed or reloaded while Edge was responding. Wait for it to finish loading, then start again. Review the report before retrying.');
  }
  console.error(String(error));
  process.exitCode = stopping ? 130 : error instanceof PatchDialogMismatch ? 75 : 1;
} finally {
  if (connected) {
    if (!stopping) await dismiss().catch(() => {});
  }
  // Killing only msedgedriver disconnects without issuing browser QUIT.
  await killDriverService.call(service).catch(error => report.push({ disconnectError: String(error) }));
  const path = join(import.meta.dir, "reports", `patch-${values.apply ? "approvals" : "preview"}-${Date.now()}.json`);
  await Bun.write(path, JSON.stringify({ exitCode: process.exitCode ?? 0, companies, apply: values.apply, report }, null, 2));
  console.log(`Organizations in scope: ${companies.join(", ") || "none verified"}`);
  console.log(`Report: ${path}`);
  process.off('SIGINT', requestStop);
  process.off('SIGTERM', requestStop);
}
