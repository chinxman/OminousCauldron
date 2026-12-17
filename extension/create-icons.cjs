// Generate the browser icons using Playwright and an installed Edge browser.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.EDGE_EXE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: true
  });
  try {
    const page = await browser.newPage();
    const icons = await page.evaluate(() => [16, 32, 48, 128].map(size => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.scale(size / 128, size / 128);
      ctx.fillStyle = '#17130f';
      ctx.beginPath(); ctx.roundRect(2, 2, 124, 124, 29); ctx.fill();
      ctx.strokeStyle = '#dfbf8c'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(19, 64); ctx.lineTo(64, 34); ctx.lineTo(109, 64); ctx.lineTo(64, 94); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(64, 19); ctx.lineTo(64, 41); ctx.moveTo(64, 87); ctx.lineTo(64, 109); ctx.stroke();
      ctx.beginPath(); ctx.arc(64, 64, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffe1a8'; ctx.beginPath(); ctx.arc(64, 64, 2.5, 0, Math.PI * 2); ctx.fill();
      return { size, png: canvas.toDataURL('image/png').split(',')[1] };
    }));
    const directory = path.join(__dirname, 'icons');
    fs.mkdirSync(directory, { recursive: true });
    for (const icon of icons) fs.writeFileSync(path.join(directory, `eye-${icon.size}.png`), Buffer.from(icon.png, 'base64'));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
