// Opens the page at many screen sizes, visits every scene, and reports words that are cut off, hidden under the menu or overlapping.
// usage: sizes.mjs <url> <out dir> [WxH ...]
import { chromium } from 'playwright-core';
const [, , U, out, ...only] = process.argv;
const ALL = ['320x568', '360x640', '390x844', '430x932', '600x960', '768x1024', '820x1180', '1024x1366', '900x900', '568x320', '667x375', '844x390', '932x430', '1024x768', '1180x820', '1280x640', '1366x768', '1920x1080', '2560x1440', '3440x1440'];
const b = await chromium.launch({ channel: 'chrome' }), list = (only.length ? only : ALL).slice(), rows = [];
const SCENES = [['film', 0], ['film', .2], ['film', .44], ['film', 1], ['short', 0], ['pound', .3], ['pound', 1], ['calc', 0], ['follows', 0], ['follows', .45], ['follows', 1], ['structures', 0], ['route', .02], ['route', .55], ['proof', 0], ['faq', 0], ['knock', 0], ['foot', 0]];
const check = ([sel]) => {
  const vw = innerWidth, vh = innerHeight, bar = document.querySelector('.top').getBoundingClientRect().bottom, root = document.querySelector('.' + sel), o = [];
  const seen = e => { for (let n = e; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden' || c.display === 'none' || +c.opacity < .5) return false; } return true; };
  const stage = ['film', 'pound', 'follows', 'route'].includes(sel), t = [];
  for (const e of root.querySelectorAll('h1,h2,h3,p,b,strong,span,em,output,a,label,summary,blockquote,dd,dt,td,th,li')) {
    if (e.closest('.slip,.coins__grid') || (sel === 'film' && e.closest('.split--open') && scrollY > 50) || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !seen(e)) continue;
    const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > vh) continue;
    const n = e.textContent.trim().slice(0, 28);
    if (!(sel === 'follows') && (r.left < -1 || r.right > vw + 1)) o.push(`off side: "${n}" ${Math.round(r.left)}..${Math.round(r.right)}`);
    if (stage && r.bottom > vh + 1) o.push(`below screen: "${n}" ${Math.round(r.bottom)}`);
    if (stage && r.top < bar - 6) o.push(`under menu: "${n}" ${Math.round(r.top)}`);
    t.push([e, r, n]);
  }
  if (stage) for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
    const [a, p, x] = t[i], [c, q, y] = t[j]; if (a.contains(c) || c.contains(a)) continue;
    const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (w > 4 && h > 6 + .22 * Math.min(parseFloat(getComputedStyle(a).fontSize), parseFloat(getComputedStyle(c).fontSize))) o.push(`overlap: "${x}" / "${y}" ${Math.round(h)}px`);
  }
  const G = root.querySelector('.coins__grid')?.getBoundingClientRect(); if (G) { const B = root.querySelector('.beats').getBoundingClientRect(), last = Math.max(...t.filter(k => k[0].closest('.beats')).map(k => k[1].bottom)); if (last > G.top + 2 && B.right > G.left && B.left < G.right && G.top > B.top) o.push(`text over coins ${Math.round(last - G.top)}px`); if (G.height < 120) o.push('coins tiny ' + Math.round(G.height)); }
  if (document.documentElement.scrollWidth > vw + 1) o.push('page scrolls sideways ' + document.documentElement.scrollWidth);
  return o;
};
async function one(s) {
  const [w, h] = s.split('x').map(Number), m = w < 1000, cx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: m, hasTouch: m }), p = await cx.newPage(), txt = [];
  p.on('pageerror', e => txt.push('ERR ' + e.message)); await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(1500);
  let k = 0; for (const [sel, q] of SCENES) {
    await p.evaluate(([sel, q]) => { const e = document.querySelector('.' + sel); scrollTo({ top: e.getBoundingClientRect().top + scrollY + q * Math.max(0, e.offsetHeight - innerHeight), behavior: 'instant' }); }, [sel, q]);
    await p.waitForTimeout(sel === 'knock' ? 1900 : 750); for (const x of await p.evaluate(check, [sel])) txt.push(`  ${sel} ${q}: ${x}`);
    await p.screenshot({ path: `${out}/${s}-${String(k++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 70 });
  }
  rows.push([s, txt]); await cx.close();
}
await Promise.all([0, 1, 2, 3].map(async () => { while (list.length) await one(list.shift()); })); await b.close();
for (const [s, t] of rows.sort((a, b) => parseInt(a[0]) - parseInt(b[0]))) console.log(s, t.length ? '\n' + [...new Set(t)].join('\n') : 'clean');
