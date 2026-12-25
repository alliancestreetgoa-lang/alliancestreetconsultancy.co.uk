// Reduced motion, tablet, wide and short windows, link targets and film smoothness.
import { chromium } from 'playwright-core';
const out = process.argv[2], b = await chromium.launch({ channel: 'chrome' }), U = 'http://localhost:4391/';
await Promise.all([[820, 1180], [1920, 940], [1024, 700]].map(async ([w, h]) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.goto(U, { waitUntil: 'networkidle' }); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/x-${w}.jpg`, type: 'jpeg', quality: 70 }); await p.evaluate(() => document.querySelector('#knock').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(1800); await p.screenshot({ path: `${out}/x-${w}-k.jpg`, type: 'jpeg', quality: 70 }); console.log(w, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); }));
const r = await b.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }); await r.goto(U, { waitUntil: 'networkidle' }); await r.screenshot({ path: `${out}/x-reduced.jpg`, type: 'jpeg', quality: 55, fullPage: true });
const p = await b.newPage({ viewport: { width: 1440, height: 860 } }); await p.goto(U + '?utm_campaign=test&gclid=1', { waitUntil: 'networkidle' });
console.log(await p.evaluate(() => document.querySelector('[data-book]').href));
const fps = p.evaluate(() => new Promise(res => { let n = 0, worst = 0, l = performance.now(), s = l; const f = t => { n++; worst = Math.max(worst, t - l); l = t; t - s < 4000 ? requestAnimationFrame(f) : res([Math.round(n / 4) + 'fps', 'worst ' + Math.round(worst) + 'ms']); }; requestAnimationFrame(f); }));
for (let i = 0; i < 60; i++) { await p.mouse.wheel(0, 90); await p.waitForTimeout(50); }
console.log(await fps);
await b.close();
