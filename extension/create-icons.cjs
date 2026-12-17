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
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#9b6039'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(64, 13); ctx.lineTo(64, 31); ctx.moveTo(64, 97); ctx.lineTo(64, 115); ctx.moveTo(37, 25); ctx.lineTo(43, 37); ctx.moveTo(91, 25); ctx.lineTo(85, 37); ctx.moveTo(37, 103); ctx.lineTo(43, 91); ctx.moveTo(91, 103); ctx.lineTo(85, 91); ctx.stroke();
      ctx.fillStyle = '#351914'; ctx.strokeStyle = '#e8bc80'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, 64); ctx.quadraticCurveTo(34, 35, 64, 39); ctx.quadraticCurveTo(94, 35, 116, 64); ctx.quadraticCurveTo(94, 93, 64, 89); ctx.quadraticCurveTo(34, 93, 12, 64); ctx.closePath(); ctx.fill(); ctx.stroke();
      const iris = ctx.createRadialGradient(60, 57, 1, 64, 64, 23); iris.addColorStop(0, '#ffe3a1'); iris.addColorStop(.55, '#dc8542'); iris.addColorStop(1, '#7d3526');
      ctx.fillStyle = iris; ctx.beginPath(); ctx.ellipse(64, 64, 13, 21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1b0d0b'; ctx.beginPath(); ctx.moveTo(64, 45); ctx.quadraticCurveTo(57, 64, 64, 83); ctx.quadraticCurveTo(71, 64, 64, 45); ctx.fill();
      ctx.fillStyle = '#fff0c1'; ctx.beginPath(); ctx.arc(60, 56, 2, 0, Math.PI * 2); ctx.fill();
      return { size, png: canvas.toDataURL('image/png').split(',')[1] };
    }));
    const directory = path.join(__dirname, 'icons');
    fs.mkdirSync(directory, { recursive: true });
    for (const icon of icons) fs.writeFileSync(path.join(directory, `eye-${icon.size}.png`), Buffer.from(icon.png, 'base64'));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
