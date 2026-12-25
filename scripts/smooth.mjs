// Scrolls the opening film like a person does and reports whether the picture ever freezes or the page stutters.
// usage: smooth.mjs <url> <out dir> [nodecoder]
import { chromium } from 'playwright-core';
const [, , U, out, mode] = process.argv, b = await chromium.launch({ channel: 'chrome' });
for (const [w, h, d] of [[1440, 860, 2], [390, 844, 3]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: d });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('response', r => r.status() >= 400 && console.log('BAD', r.url()));
  if (mode === 'nodecoder') await p.addInitScript(() => { delete window.VideoDecoder; });
  await p.goto(U, { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  const run = async (label, n, dy, gap) => {
    await p.evaluate(() => {
      const cv = document.querySelector('.film canvas'), c = document.createElement('canvas'); c.width = 160; c.height = 96; const x = c.getContext('2d', { willReadFrequently: true });
      const R = window.__r = { on: true, rows: [] }; let old, y0 = scrollY, l = performance.now();
      const f = t => { x.drawImage(cv, 0, 0, 160, 96); const a = x.getImageData(0, 0, 160, 96).data; let s = 0; if (old) for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i + 1] - old[i + 1]); old = a; R.rows.push([t - l, scrollY - y0, s / 15360]); l = t; y0 = scrollY; if (R.on) requestAnimationFrame(f); }; requestAnimationFrame(f);
    });
    for (let i = 0; i < n; i++) { await p.mouse.wheel(0, dy); await p.waitForTimeout(gap); }
    await p.waitForTimeout(500);
    const r = (await p.evaluate(() => { window.__r.on = false; return window.__r.rows; })).slice(2), mv = r.filter(q => Math.abs(q[1]) >= 1);
    let run = 0, worst = 0; for (const q of mv) { run = q[2] === 0 ? run + 1 : 0; worst = Math.max(worst, run); }
    console.log(w, label, '| moving ticks', mv.length, '| picture frozen in', mv.filter(q => q[2] === 0).length, 'longest', worst, '| slow ticks >25ms', r.filter(q => q[0] > 25).length, 'worst', Math.round(Math.max(...r.map(q => q[0]))) + 'ms');
  };
  await p.mouse.move(w / 2, h / 2);
  await run('slow down', 60, 40, 50); await run('fast down', 12, 300, 60); await run('fast up', 14, -400, 50);
  if (mode !== 'nodecoder') for (const q of [0, .1, .22, .34, .42, .52, .62, .72, .8, .88, 1]) {
    await p.evaluate(q => { const f = document.querySelector('.film'); scrollTo({ top: q * (f.offsetHeight - innerHeight), behavior: 'instant' }); }, q); await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/s-${w}-${String(q * 100).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 80 });
  }
  await p.close();
}
await b.close();
