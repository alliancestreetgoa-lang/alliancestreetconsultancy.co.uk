import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ukKeep, uaeKeep } from './calc';
import { map } from './map-data';
import { tall } from './film';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const gbp = (n: number) => '£' + Math.round(n).toLocaleString('en-GB');

/* £100 as a hundred coins: tax drops out and leaves the holes behind. */
export function initCoins(calm: boolean) {
  const grid = $('.coins__grid'), sum = $<HTMLOutputElement>('.coins__sum output'), label = $('.coins__sum span');
  grid.innerHTML = Array.from({ length: 100 }, () => '<div class="coin"><i></i></div>').join('');
  const c = gsap.utils.toArray<HTMLElement>('.coin i');
  const RED = '#c6102e', DARK = '#8b0b20', GREEN = '#0b8a4a', INK = '#0a0a0a';
  if (calm) {
    c.forEach((e, i) => (e.style.background = i < 25 ? RED : i < 54 ? DARK : i === 54 ? `linear-gradient(90deg,${DARK} 50%,${INK} 50%)` : INK));
    sum.textContent = '£45.49'; return;
  }
  const beats = gsap.utils.toArray<HTMLElement>('.beats li'), v = { n: 100 };
  const show = () => (sum.textContent = Number.isInteger(+v.n.toFixed(2)) ? '£' + v.n.toFixed(0) : '£' + v.n.toFixed(2));
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.pound', start: 'top top', end: 'bottom bottom', scrub: true }, onUpdate: () => { show(); label.textContent = tl.time() >= 72 ? 'You keep at least' : 'You keep'; } });
  const swap = (a: number, at: number) => tl.to(beats[a], { autoAlpha: 0, y: -24, duration: 3 }, at).fromTo(beats[a + 1], { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 3 }, at + 3);
  const fall = (from: number, to: number, col: string, at: number) => {
    const set = c.slice(from, to);
    tl.to(set, { backgroundColor: col, duration: 1, stagger: { amount: 5 } }, at)
      .to(set, { y: () => innerHeight * 0.75, x: i => ((i * 37) % 90) - 45, scale: 0.7, duration: 9, ease: 'power2.in', stagger: { amount: 6, from: 'end' } }, at + 6)
      .to(set, { autoAlpha: 0, duration: 1.5, stagger: { amount: 6, from: 'end' } }, at + 13);
  };
  swap(0, 10); fall(0, 25, RED, 14); tl.to(v, { n: 75, duration: 12 }, 18);
  swap(1, 36); fall(25, 54, DARK, 40);
  // the half coin: £29.51 takes just over half of number 55
  tl.set(c[54], { background: `linear-gradient(90deg,${DARK} 51%,${INK} 51%)` }, 46).to(c[54], { clipPath: 'inset(0 0 0 51%)', duration: 4 }, 50);
  tl.to(v, { n: 45.49, duration: 12 }, 44);
  swap(2, 66);
  tl.set(c[54], { clipPath: 'inset(0 0 0 0%)', background: GREEN }, 71);
  tl.to(c.slice(55), { backgroundColor: GREEN, duration: 2, stagger: { amount: 4 } }, 70)
    .fromTo(c.slice(9, 54), { y: () => -innerHeight * 0.8, x: 0, scale: 1, backgroundColor: GREEN, autoAlpha: 1 },
      { y: 0, duration: 9, ease: 'bounce.out', stagger: { amount: 8, from: 'end' }, immediateRender: false }, 72)
    .to(v, { n: 91, duration: 15 }, 72)
    .to(sum, { color: GREEN, duration: 3 }, 74)
    .to({}, { duration: 8 }, 92);
}

export function initCalc() {
  const p = $<HTMLInputElement>('#p');
  const run = () => {
    const n = +p.value, u = ukKeep(n), a = uaeKeep(n);
    $('#pv').textContent = gbp(n); $('#ukv').textContent = 'keeps ' + gbp(u); $('#aev').textContent = 'keeps ' + gbp(a);
    $('#dv').textContent = gbp(Math.round((a - u) / 100) * 100);
    $('#ukb').style.width = (u / n) * 100 + '%'; $('#aeb').style.width = (a / n) * 100 + '%';
    p.setAttribute('aria-valuetext', gbp(n));
  };
  p.addEventListener('input', run); run();
}

/* Luggage tags on a rail. They swing with your scroll speed. */
export function initFollows() {
  const track = $('.follows__track'), stage = $('.follows__stage'), box = $('.follows');
  stage.style.overflow = 'hidden';
  const dist = () => Math.max(0, track.scrollWidth - innerWidth);
  // The browser itself holds the rail still (sticky), so it cannot jump on phones.
  const fit = () => { box.style.height = stage.offsetHeight + dist() * 1.15 + 'px'; };
  fit(); ScrollTrigger.addEventListener('refreshInit', fit);
  const slide = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: box, start: 'top top', end: () => '+=' + dist() * 1.15, scrub: true, invalidateOnRefresh: true } });
  const tags = gsap.utils.toArray<HTMLElement>('.tag');
  const swing = tags.map(t => gsap.quickTo(t, 'rotation', { duration: 0.9, ease: 'elastic.out(1,0.45)' }));
  ScrollTrigger.create({ trigger: box, start: 'top bottom', end: () => '+=' + (dist() * 1.15 + innerHeight), onUpdate: s => { const r = gsap.utils.clamp(-9, 9, s.getVelocity() / 260); swing.forEach((f, i) => f(r * (0.7 + (i % 3) * 0.2))); } });
  ScrollTrigger.addEventListener('scrollEnd', () => swing.forEach(f => f(0)));
  // Keyboard users: bring a focused link inside the rail into view.
  track.querySelector('a')!.addEventListener('focus', e => { stage.scrollLeft = 0; if ((e.target as HTMLElement).matches(':focus-visible')) { scrollTo(0, slide.scrollTrigger!.end); } });
}

export function initRows() {
  gsap.utils.toArray<HTMLElement>('.row .big').forEach(h => gsap.fromTo(h, { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', ease: 'none', scrollTrigger: { trigger: h, start: 'top 88%', end: 'top 45%', scrub: true } }));
}

export function drawMap() {
  const [lx, ly] = map.london, [dx, dy] = map.dubai;
  $('.route__base').innerHTML = `<path d="${map.base}" fill="#4d4d4d"/><path d="${map.uk}" fill="#ff4d63"/><path d="${map.uae}" fill="#2fd67b"/>`;
  $('.route__live').innerHTML = `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${lx}" y1="${ly}" x2="${dx}" y2="${dy}"><stop offset="0" stop-color="#ff4d63"/><stop offset="1" stop-color="#2fd67b"/></linearGradient></defs>
  <path d="${map.route}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2" stroke-dasharray="2 9" stroke-linecap="round"/>
  <path class="route__line" d="${map.route}" fill="none" stroke="url(#g)" stroke-width="5"/>
  <g class="route__pins"></g><circle cx="${dx}" cy="${dy}" r="0" class="route__ring" fill="none" stroke="#2fd67b" stroke-width="3"/>
  <g class="route__plane"><path d="M24 0 6-4-4-20h-5l5 16-11 1-5-6h-4l3 9-3 9h4l5-6 11 1-5 16h5L6 4z" fill="#fff"/></g>`;
}

export function initRoute() {
  const line = $<SVGPathElement>('.route__line'), plane = $('.route__plane'), pins = $('.route__pins');
  const len = line.getTotalLength(), stops = gsap.utils.toArray<HTMLElement>('.stops li'), n = stops.length;
  const at = (i: number) => i / (n - 1);
  stops.forEach((_, i) => { const p = line.getPointAtLength(len * at(i)); pins.insertAdjacentHTML('beforeend', `<circle cx="${p.x}" cy="${p.y}" r="8" fill="#0a0a0a" stroke="#fff" stroke-width="3"/>`); });
  const dots = [...pins.children] as SVGCircleElement[];
  const world = $('.route__world');
  line.style.strokeDasharray = String(len);
  const s = { t: 0 };
  const put = () => {
    const d = len * s.t, a = line.getPointAtLength(Math.max(0, d - 2)), b = line.getPointAtLength(Math.min(len, d + 2));
    plane.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI}) scale(1.35)`);
    line.style.strokeDashoffset = String(len - d);
    dots.forEach((c, i) => c.setAttribute('fill', s.t >= at(i) - 0.01 ? '#2fd67b' : '#0a0a0a'));
    // Phones see a window of the map that travels with the plane. The map is drawn once and slid, never redrawn.
    if (tall.matches) {
      const k = world.offsetHeight / 860, vw = innerWidth / k;
      world.style.transform = `translate3d(${-Math.min(1440 - vw, Math.max(0, b.x - vw / 2)) * k}px,${-(b.y - 430) * 0.55 * k}px,0)`;
    } else world.style.transform = '';
  };
  put();
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.route', start: 'top top', end: 'bottom bottom', scrub: true, onRefresh: put }, onUpdate: put });
  for (let i = 1; i < n; i++) {
    const t = i * 10;
    tl.to(s, { t: at(i), duration: 6, ease: 'sine.inOut' }, t - 4)
      .to(stops[i - 1], { autoAlpha: 0, y: -30, duration: 2 }, t - 2)
      .fromTo(stops[i], { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 2 }, t);
  }
  tl.to('.route__ring', { attr: { r: 70 }, opacity: 0, duration: 6 }, 52).to({}, { duration: 4 }, 56);
}

export function initKnock() {
  gsap.timeline({ scrollTrigger: { trigger: '.knock', start: 'top 45%', once: true } })
    .from('.split--knock .l', { scale: 1.5, autoAlpha: 0, duration: 0.28, ease: 'power4.in' })
    .fromTo('.knock>img', { scale: 1.02 }, { scale: 1, duration: 0.2 })
    .from('.split--knock .r', { scale: 1.5, autoAlpha: 0, duration: 0.28, ease: 'power4.in' }, '+=0.12')
    .fromTo('.knock>img', { scale: 1.03 }, { scale: 1, duration: 0.25 });
}
