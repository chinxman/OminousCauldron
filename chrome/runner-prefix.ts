// This script runs in the selected tab's isolated extension world.
if (!(globalThis as any).__friendPatchRunner) {
(globalThis as any).__friendPatchRunner = true;
const extensionApi = (globalThis as any).browser ?? chrome;
class PatchDialogMismatch extends Error {}
class DeviceRowMissing extends Error {}
let stopping = false;
let running = false;
let outcome = 'Ready';
let pacingTimeMs = 0;
let actionDelayMs = 0;
let passAttempt = 1;
const applyRequests = new Set<string>();
const report: object[] = [];
let companies: string[] = [];
const lines: string[] = [];
const values = { apply: false, unfiltered: false, patches: 'os', here: false, company: undefined as string | undefined, devices: undefined as string | undefined };
async function persistReport() {
  await extensionApi.storage.local.set({ friendPatchReport: { createdAt: new Date().toISOString(), apply: values.apply, companies, report, log: lines } });
}
const console = { log: (...args: unknown[]) => {
  lines.push(args.map(value => typeof value === 'string' ? value : JSON.stringify(value)).join(' '));
  if (lines.length > 500) lines.shift();
} };
async function paceAction() {
  if (stopping) throw Error('Stopped by user.');
  const begin = performance.now();
  const end = begin + actionDelayMs;
  while (performance.now() < end) {
    await new Promise(resolve => setTimeout(resolve, Math.min(100, end - performance.now())));
    if (stopping) throw Error('Stopped by user.');
  }
  pacingTimeMs += performance.now() - begin;
}
async function read<T>(fn: (...args: any[]) => T, ...args: any[]): Promise<T> {
  if (stopping) throw Error('Stopped by user.');
  if (!isDevicesPage()) throw Error('Devices page changed; stopped.');
  return fn(...args);
}
function isDevicesPage() {
  const host = location.hostname.toLowerCase();
  return location.protocol === 'https:' && (host === 'app.ninjarmm.com' || host.endsWith('.rmmservice.com')) && location.hash === '#/deviceSearch';
}
async function press(key: string, target?: HTMLElement) {
  if (stopping) throw Error('Stopped by user.');
  if (target) {
    if (!target.isConnected) throw Error('Missing control: detached menu');
    target.focus();
    if (document.activeElement !== target) throw Error('Missing control: menu focus');
  }
  const receiver = document.activeElement || document.body;
  receiver.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  receiver.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
}
async function browserClick(target: HTMLElement) {
  if (stopping || !target.isConnected) throw Error('Missing control: detached target');
  const init = { bubbles: true, cancelable: true, button: 0, pointerId: 1, pointerType: 'mouse', isPrimary: true };
  target.dispatchEvent(new PointerEvent('pointerdown', init));
  target.dispatchEvent(new MouseEvent('mousedown', init));
  target.dispatchEvent(new PointerEvent('pointerup', init));
  target.dispatchEvent(new MouseEvent('mouseup', init));
  target.click();
}
