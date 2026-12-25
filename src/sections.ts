import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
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
  $('.route__base').innerHTML = `<path d="${map.base}" stroke="#4d4d4d"/><path class="route__far" d="${map.far}" stroke="#4d4d4d"/><path d="${map.uk}" stroke="#ff4d63"/><path d="${map.uae}" stroke="#2fd67b"/>`;
  $('.route__live').innerHTML = `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${lx}" y1="${ly}" x2="${dx}" y2="${dy}"><stop offset="0" stop-color="#ff4d63"/><stop offset="1" stop-color="#2fd67b"/></linearGradient></defs>
  <path class="route__way" d="${map.route}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2" stroke-dasharray="2 9" stroke-linecap="round"/>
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
  const world = $('.route__world'), stage = $('.route__stage'), top = $('.top');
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
    }
  };
  // Wide screens show the whole route at once, between the menu and the bottom edge.
  const fit = () => {
    if (!tall.matches) {
      const W = stage.offsetWidth, H = stage.offsetHeight, [lx, ly] = map.london, [dx, dy] = map.dubai;
      const y0 = top.offsetHeight + Math.min(56, H * 0.09), y1 = H - Math.min(64, H * 0.09);
      const k = Math.min((y1 - y0) / (dy - ly), (W - 120) / (dx - lx));
      world.style.cssText = `inset:0 auto auto 0;width:${1440 * k}px;height:${860 * k}px;transform:translate(${W / 2 - ((lx + dx) / 2) * k}px,${(y0 + y1) / 2 - ((ly + dy) / 2) * k}px)`;
    }
    put();
  };
  fit(); addEventListener('resize', fit);
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.route', start: 'top top', end: 'bottom bottom', scrub: 0.6, onRefresh: fit }, onUpdate: put });
  // The plane never stops moving; each card changes as it reaches the next stop.
  tl.to(s, { t: 1, duration: (n - 1) * 10 }, 0);
  for (let i = 1; i < n; i++) {
    const t = i * 10;
    tl.to(stops[i - 1], { autoAlpha: 0, y: -30, duration: 2 }, t - 2)
      .fromTo(stops[i], { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 2 }, t);
  }
  tl.to('.route__ring', { attr: { r: 70 }, opacity: 0, duration: 6 }, 52).to({}, { duration: 4 }, 56);
}

/* The map section arrives with the scroll: title rises, map fades up, stops appear from London to Dubai, then the card. */
export function initRouteReveal() {
  gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: { trigger: '.route', start: 'top 85%', end: 'top top', scrub: 0.6 } })
    .fromTo('.route__base', { opacity: 0, y: 90 }, { opacity: 1, y: 0, duration: 7 }, 0)
    .fromTo('.route .rise>span', { yPercent: 110 }, { yPercent: 0, duration: 4.5, stagger: 1.2 }, 1.5)
    .fromTo('.route__way', { opacity: 0 }, { opacity: 1, duration: 4 }, 3)
    .fromTo('.route__pins circle', { attr: { r: 0 }, opacity: 0 }, { attr: { r: 8 }, opacity: 1, duration: 2, stagger: 0.8, ease: 'back.out(2)' }, 3)
    .fromTo('.route__plane', { opacity: 0 }, { opacity: 1, duration: 2 }, 3)
    .fromTo('.stops', { y: 110, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 3.5 }, 6.5);
}

/* Every section arrives with the scroll: headings rise line by line, then what belongs to them follows. Each plays once.
   Things are only see-through while they wait, never removed, so screen readers and search engines always have them. */
export function initReveals() {
  gsap.registerPlugin(SplitText);
  const all = (s: string) => gsap.utils.toArray<HTMLElement>(s);
  const enter = (trigger: Element, play: () => void, start = 'top 86%') => ScrollTrigger.create({ trigger, start, once: true, onEnter: play });

  // Headings. The lines are found at the moment of play and put back afterwards, so a resized window wraps as normal.
  all('main .mid, .follows__head .big').forEach(h => {
    gsap.set(h, { opacity: 0 });
    enter(h, () => {
      const split = SplitText.create(h, { type: 'lines', mask: 'lines', linesClass: 'ln' });
      gsap.set(h, { opacity: 1 });
      gsap.from(split.lines, { yPercent: 115, duration: 1, stagger: 0.12, ease: 'power4.out', onComplete: () => split.revert() });
    }, 'top 90%');
  });

  // Blocks that rise softly, one after the other within their group.
  const rise = (items: string, each = 0.1, y = 48) => {
    const groups = new Map<Element, HTMLElement[]>();
    all(items).forEach(e => groups.set(e.parentElement!, [...(groups.get(e.parentElement!) ?? []), e]));
    groups.forEach((list, parent) => {
      gsap.set(list, { opacity: 0, y });
      enter(parent, () => gsap.to(list, { opacity: 1, y: 0, duration: 0.9, stagger: each, ease: 'power3.out', clearProps: 'transform,opacity' }));
    });
  };
  rise('.short__in>div>p');
  rise('.quotes blockquote', 0.14);
  rise('.facts>div', 0.15);
  rise('.faq details', 0.06, 32);
  rise('.cards>*', 0.1);
  rise('.foot__in>*', 0.08, 32);
  // These stand far apart, so each waits for its own turn.
  all('.pound .big, .row>div, .calc__in, .calc__out, .calc .note, .structures .after, .more .sources, .more .note, .card--knock').forEach(e => {
    gsap.set(e, { opacity: 0, y: 48 });
    enter(e, () => gsap.to(e, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity' }), 'top 94%');
  });
  // The two bars of the calculator fill up, the UK one first.
  gsap.set('.bar', { opacity: 0 }); gsap.set('.bar i', { scaleX: 0, transformOrigin: '0 50%' });
  enter($('.bars'), () => { gsap.to('.bar', { opacity: 1, duration: 0.5, stagger: 0.25 }); gsap.to('.bar i', { scaleX: 1, duration: 1.5, stagger: 0.25, ease: 'power3.inOut' }); });

  // £100: the coins appear row by row as the section comes up.
  gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: { trigger: '.pound', start: 'top 70%', end: 'top 5%', scrub: 0.6 } })
    .fromTo('.beats', { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 3 }, 1)
    .fromTo('.coin', { scale: 0 }, { scale: 1, duration: 1.2, stagger: { amount: 5 } }, 0)
    .fromTo('.coins__sum, .pound__note', { opacity: 0 }, { opacity: 1, duration: 2 }, 4);
  // UK rules: the luggage tags drop onto the rail.
  gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: { trigger: '.follows', start: 'top 70%', end: 'top top', scrub: 0.6 } })
    .fromTo('.follows__head .lead', { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 4 }, 2)
    .fromTo('.tag', { y: () => -0.5 * innerHeight, opacity: 0 }, { y: 0, opacity: 1, duration: 6, stagger: 0.6 }, 1);
}

/* The three figures count up from zero, one after the other, the first time they come into view. The page itself holds the real numbers. */
export function initFacts() {
  gsap.utils.toArray<HTMLElement>('.facts dd').forEach((el, i) => {
    const end = parseInt(el.textContent!, 10), n = { v: 0 };
    const show = () => { el.textContent = Math.round(n.v) + '+'; };
    show();
    gsap.to(n, { v: end, duration: 1.8, delay: i * 0.15, ease: 'power3.out', onUpdate: show, scrollTrigger: { trigger: '.facts', start: 'top 82%', once: true } });
  });
}

export function initKnock() {
  gsap.timeline({ scrollTrigger: { trigger: '.knock', start: 'top 45%', once: true } })
    .from('.split--knock .l', { scale: 1.5, autoAlpha: 0, duration: 0.28, ease: 'power4.in' })
    .fromTo('.knock>img', { scale: 1.02 }, { scale: 1, duration: 0.2 })
    .from('.split--knock .r', { scale: 1.5, autoAlpha: 0, duration: 0.28, ease: 'power4.in' }, '+=0.12')
    .fromTo('.knock>img', { scale: 1.03 }, { scale: 1, duration: 0.25 });
}
