const start = document.getElementById('start');
const stop = document.getElementById('stop');
const download = document.getElementById('download');
const delay = document.getElementById('delay');
const status = document.getElementById('status');
const log = document.getElementById('log');
const extensionApi = globalThis.browser ?? globalThis.chrome;
let tabId;
let latestReport;
const pupil = document.getElementById('pupil');
const eye = document.querySelector('.eye svg');
function moveEye(event) {
  const bounds = eye.getBoundingClientRect();
  const dx = event.clientX - (bounds.left + bounds.width / 2);
  const dy = event.clientY - (bounds.top + bounds.height / 2);
  const distance = Math.max(140, Math.hypot(dx, dy));
  pupil.setAttribute('transform', `translate(${(5 * dx / distance).toFixed(2)} ${(3 * dy / distance).toFixed(2)})`);
}
document.addEventListener('pointermove', moveEye);
document.addEventListener('pointerleave', () => pupil.setAttribute('transform', 'translate(0 0)'));

async function send(type, extra = {}) {
  return extensionApi.tabs.sendMessage(tabId, { source: 'friend-patch', type, ...extra });
}
async function refresh() {
  if (!tabId) return;
  try {
    const state = await send('status');
    start.disabled = state.running;
    stop.disabled = !state.running || state.stopping;
    delay.disabled = state.running;
    if (state.lines.length) log.textContent = state.lines.join('\n');
    status.textContent = state.running && state.stopping ? 'Stopping...' : state.outcome;
    if (state.report.length) {
      latestReport = { apply: state.apply, companies: state.companies, report: state.report, log: state.lines };
      download.disabled = false;
    }
  } catch { /* The tab can navigate or close. */ }
}
start.addEventListener('click', async () => {
  try {
    const [tab] = await extensionApi.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('Select the NinjaOne Devices tab first.');
    tabId = tab.id;
    await extensionApi.scripting.executeScript({ target: { tabId }, files: ['runner.js'] });
    const response = await send('start', { preview: false, multiplier: Number(delay.value) });
    if (response.error) throw new Error(response.error);
    await refresh();
  } catch (error) { status.textContent = error.message || String(error); }
});
stop.addEventListener('click', async () => { try { await send('stop'); await refresh(); } catch (error) { status.textContent = String(error); } });
download.addEventListener('click', () => {
  if (!latestReport) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(latestReport, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `friend-patch-report-${Date.now()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
(async () => {
  const [tab] = await extensionApi.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id;
  const saved = await extensionApi.storage.local.get('friendPatchReport');
  if (saved.friendPatchReport) { latestReport = saved.friendPatchReport; download.disabled = false; }
  await refresh();
  setInterval(refresh, 500);
})();
