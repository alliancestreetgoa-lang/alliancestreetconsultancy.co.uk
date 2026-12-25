// Flicks through the opening film like a thumb does on a phone and reports what the eye would notice.
// usage: phone.mjs <url> [chrome|webkit] [mbit/s]
import { chromium, webkit } from 'playwright-core';
const [, , U, eng = 'chrome', mbit] = process.argv;
const b = eng === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
const cx = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const p = await cx.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('response', r => r.status() >= 400 && console.log('BAD', r.url()));
await p.addInitScript(() => {
  const tag = new WeakMap(), cib = window.createImageBitmap, D = CanvasRenderingContext2D.prototype.drawImage, G = CanvasRenderingContext2D.prototype.getImageData;
  const S = window.__s = { draws: [], read: 0, live: 0 };
  window.createImageBitmap = (src, ...a) => { const t = src.timestamp; return cib.call(window, src, ...a).then(m => { if (t !== undefined) tag.set(m, t / 1000); return m; }); };
  CanvasRenderingContext2D.prototype.drawImage = function (im, ...a) { if (this.canvas.classList.contains('film__canvas') && tag.has(im)) S.draws.push([tag.get(im), this.globalAlpha]); return D.call(this, im, ...a); };
  CanvasRenderingContext2D.prototype.getImageData = function (...a) { const t = performance.now(); const r = G.apply(this, a); S.read += performance.now() - t; S.reads = (S.reads || 0) + 1; return r; };
});
if (eng !== 'webkit') { const c = await cx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  if (mbit) { await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: mbit * 125000, uploadThroughput: 250000 }); } }
await p.goto(U, { waitUntil: mbit ? 'load' : 'networkidle' }); await p.waitForTimeout(mbit ? 1500 : 1000);
const run = (label, flicks) => p.evaluate(async ([label, flicks]) => {
  const f = document.querySelector('.film'), S = window.__s, max = f.offsetHeight - innerHeight, rows = [], N = 599; S.read = 0; S.reads = 0; S.draws.length = 0;
  let y = label.includes('up') ? max : 0; scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 1200)); S.draws.length = 0;
  let last = performance.now(), shown = null, still = 0, worst = 0, frozen = 0, moving = 0, ghost = 0, off = [];
  for (const [v0, ms] of flicks) { // v0 px/s, momentum decays like iOS
    const t0 = performance.now(); let v = v0, prev = t0;
    while (performance.now() - t0 < ms) {
      await new Promise(requestAnimationFrame); const n = performance.now(), dt = Math.min(100, n - prev); prev = n;
      v = v0 * Math.exp(-(n - t0) / 325 * .65); y = Math.max(0, Math.min(max, y + v * dt / 1000)); scrollTo({ top: y, behavior: 'instant' });
      rows.push(n - last); last = n;
      const d = S.draws.splice(0); if (y <= 0 || y >= max || Math.abs(v) < 60) continue;
      moving++; if (d.length) { const a = d[0][0], e = d[1], now = e ? a + (e[0] - a) * e[1] : a; if (e && Math.abs(e[0] - a) > 8 && e[1] > .1 && e[1] < .9) ghost++; if (shown !== null && Math.abs(now - shown) < .02) { frozen++; still++; } else still = 0; shown = now; off.push(Math.abs(now - y / max * N)); } else { frozen++; still++; }
      worst = Math.max(worst, still);
    }
  }
  rows.sort((a, b) => a - b); off.sort((a, b) => a - b); const q = (a, x) => (a[Math.floor(a.length * x)] || 0).toFixed(1);
  return `${label.padEnd(12)} frames ${rows.length} | gap ms median ${q(rows, .5)} p95 ${q(rows, .95)} worst ${q(rows, .999)} | slow>25ms ${rows.filter(r => r > 25).length} | moving ${moving} frozen ${frozen} longest ${worst} | double image ${ghost} | behind by p50 ${q(off, .5)} p95 ${q(off, .95)} film frames | readback ${S.reads}x ${(S.read / Math.max(1, S.reads)).toFixed(1)}ms`;
}, [label, flicks]);
console.log(eng, mbit ? mbit + ' Mbit' : '');
if (mbit) console.log(await run('first look', [[900, 1400], [1200, 1400], [1200, 1400]]));
else { console.log(await run('slow down', [[500, 1500], [500, 1500], [500, 1500], [500, 1500]])); console.log(await run('flick down', [[2200, 1300], [2200, 1300], [2200, 1300]])); console.log(await run('flick up', [[-2600, 1300], [-2600, 1300], [-2600, 1300]])); }
await b.close();
