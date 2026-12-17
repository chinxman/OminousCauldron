const scan = document.getElementById('scan');
const status = document.getElementById('status');
const results = document.getElementById('results');
const download = document.getElementById('download');
let report = null;

// Executed in the selected tab; it reads the currently rendered page only.
function inspectDevices() {
  if (location.protocol !== 'https:' || !location.hostname.toLowerCase().endsWith('.rmmservice.com') || location.hash !== '#/deviceSearch') {
    throw new Error('Open a NinjaOne Devices page at an rmmservice.com address.');
  }
  const rows = [...document.querySelectorAll('tr[data-table-row-id]')].map(row => ({
    id: row.id,
    device: row.querySelector('[data-test-column-id="name"]')?.textContent?.trim() ?? '',
    organization: row.querySelector('[data-test-column-id="clientName"]')?.textContent?.trim() ?? '',
    osPatches: !!row.querySelector('button[aria-label="OS patches"]'),
    softwarePatches: !!row.querySelector('button[aria-label="Software patches"]')
  }));
  if (rows.some(row => !row.organization)) throw new Error('Show the Organization column before previewing.');
  if (rows.some(row => !row.device || !/^device-search-table-\d+$/.test(row.id))) throw new Error('The device table changed. Preview stopped.');
  const text = document.body.innerText;
  const range = text.match(/([\d,]+)\s*[-–]\s*([\d,]+)\s+of\s+([\d,]+)/i);
  const total = text.match(/([\d,]+) Results?\b/i)?.[1] ?? range?.[3] ?? null;
  if (!rows.length && total !== '0') throw new Error('The device table is not ready. Wait for it to load and try again.');
  return { createdAt: new Date().toISOString(), mode: 'visible-page-preview', url: location.origin + location.pathname + location.hash, total, devices: rows };
}

scan.addEventListener('click', async () => {
  report = null;
  results.replaceChildren();
  download.disabled = true;
  scan.disabled = true;
  status.textContent = 'Reading the current Devices page...';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('Select the NinjaOne Devices tab first.');
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: inspectDevices });
    report = result;
    for (const row of report.devices) {
      const item = document.createElement('div');
      item.className = 'device';
      const name = document.createElement('strong');
      name.textContent = row.device;
      const detail = document.createElement('span');
      detail.textContent = `${row.organization} · OS: ${row.osPatches ? 'indicator shown' : 'none shown'} · Software: ${row.softwarePatches ? 'indicator shown' : 'none shown'}`;
      item.append(name, detail);
      results.append(item);
    }
    status.textContent = `Previewed ${report.devices.length} device(s) on this page.`;
    download.disabled = false;
  } catch (error) {
    status.textContent = error.message || String(error);
  } finally {
    scan.disabled = false;
  }
});

download.addEventListener('click', () => {
  if (!report) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `friend-patch-preview-${Date.now()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
