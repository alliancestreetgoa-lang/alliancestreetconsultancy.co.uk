// node scripts/shots.mjs <d|m> <outdir> : screenshots down the whole page, plus console errors and overflow.
import { chromium } from 'playwright-core';
const [, , kind, out] = process.argv;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: kind === 'm' ? { width: 390, height: 844 } : { width: 1440, height: 860 }, deviceScaleFactor: 1, hasTouch: kind === 'm', isMobile: kind === 'm' });
p.on('console', m => m.type() === 'error' && console.log('console', m.text())); p.on('pageerror', e => console.log('ERR', e.message));
p.on('requestfailed', r => console.log('FAILED', r.url()));
await p.goto('http://localhost:4391/', { waitUntil: 'networkidle' });
const spots = await p.evaluate(() => {
  const o = [], add = (n, y) => o.push([n, Math.round(y)]), vh = innerHeight, top = s => document.querySelector(s).getBoundingClientRect().top + scrollY, h = s => document.querySelector(s).offsetHeight;
  for (const f of [0, .12, .2, .28, .36, .46, .56, .64, .78, .97]) add('film' + f, f * (h('.film') - vh));
  for (const f of [.02, .3, .52, .62, .8, .98]) add('pound' + f, top('.pound') + f * (h('.pound') - vh));
  add('calc', top('.calc') - 40);
  const F = document.querySelector('.follows__stage'), sp = F.closest('.pin-spacer'), t = sp.getBoundingClientRect().top + scrollY, d = sp.offsetHeight - vh;
  for (const f of [0, .4, .75, 1]) add('follows' + f, t + f * d);
  add('structures', top('.structures')); add('rows', top('.rows') + 100);
  for (const f of [.02, .4, .7, .98]) add('route' + f, top('.route') + f * (h('.route') - vh));
  add('proof', top('.proof')); add('faq', top('.faq')); add('knock', top('.knock')); add('foot', 1e7);
  return o;
});
let i = 0;
for (const [n, y] of spots) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(1350); await p.screenshot({ path: `${out}/${String(i++).padStart(2, '0')}-${n}.jpg`, type: 'jpeg', quality: 70 }); }
console.log(kind, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'height', await p.evaluate(() => document.body.scrollHeight));
await b.close();
