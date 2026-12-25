import gsap from 'gsap';
import { PATH, ZOOM_D, ZOOM_M } from './motion';

declare const __FRAMES__: [number, number];

export function initFilm() {
  const root = document.querySelector<HTMLElement>('.film')!;
  const cv = root.querySelector('canvas')!, ctx = cv.getContext('2d')!;
  const small = matchMedia('(max-width: 599px)').matches;  // phones get the light portrait frames
  const narrow = matchMedia('(max-width: 899px)').matches; // stacked words, door sits lower
  const N = __FRAMES__[small ? 1 : 0], STEP = small ? 3 : 2, ZOOM = small ? ZOOM_M : ZOOM_D;
  const dir = import.meta.env.BASE_URL + (small ? 'film/v2/m/' : 'film/v2/d/');
  const saver = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  const name = (i: number) => String(i).padStart(3, '0') + '.webp';
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const state = { p: 0, zoom: 1, lift: narrow ? 1 : 0 };

  /* ---- pictures: files load coarse to fine; only those near the camera are kept decoded, off the main thread ---- */
  const files: (Blob | undefined)[] = new Array(N), ready = new Map<number, ImageBitmap>(), busy = new Set<number>();
  const AHEAD = small ? 9 : 14, BACK = small ? 5 : 7, COARSE = 16;
  let cur = 0, way = 1, dirty = true;
  function decode() {
    const c = Math.round(cur);
    const keep = (i: number) => i % COARSE === 0 || (i >= c - AHEAD - 3 && i <= c + AHEAD + 3);
    for (const [i, b] of ready) if (!keep(i)) { b.close(); ready.delete(i); }
    const list = [c];
    for (let k = 1; k <= AHEAD; k++) { list.push(c + k * way); if (k <= BACK) list.push(c - k * way); }
    for (let i = 0; i < N; i += COARSE) list.push(i);
    for (const i of list) {
      if (busy.size >= 4) return;
      if (i < 0 || i >= N || ready.has(i) || busy.has(i) || !files[i]) continue;
      busy.add(i);
      createImageBitmap(files[i]!).then(b => { ready.set(i, b); if (Math.abs(i - cur) < COARSE) dirty = true; }, () => { files[i] = undefined; })
        .finally(() => { busy.delete(i); decode(); });
    }
  }
  const order: number[] = [], seen = new Set<number>();
  // Data-saver visitors get every fourth frame, which still reads as one move.
  for (const s of saver ? [16, 8, 4] : [16, 8, 4, 2, 1]) for (let i = 0; i < N; i += s) if (!seen.has(i)) { seen.add(i); order.push(i); }
  let next = 0;
  const pull = async (): Promise<void> => {
    const i = order[next++]; if (i === undefined) return;
    try { const r = await fetch(dir + name(i)); if (r.ok) { files[i] = await r.blob(); decode(); } } catch { /* a missing frame is bridged by its neighbours */ }
    return pull();
  };
  const start = () => { for (let k = 0; k < 6; k++) pull(); };
  // The opening picture is already on screen, so the film waits for the page itself to finish.
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });

  /* ---- 4K picture, shown when the scroll rests ---- */
  const useHi = !small && !saver;
  let hi: { i: number; b: ImageBitmap; a: number } | undefined, want = -1;
  const dropHi = () => { hi?.b.close(); hi = undefined; };
  async function sharpen(i: number) {
    if (hi?.i === i || want === i) return;
    want = i;
    try {
      const blob = await (await fetch(import.meta.env.BASE_URL + 'film/v2/k/' + name(i))).blob();
      const w = Math.round(clamp(Math.max(cv.width, cv.height * 1.768) * state.zoom, 1920, 3818));
      const b = await createImageBitmap(blob, { resizeWidth: w, resizeQuality: 'high' }).catch(() => createImageBitmap(blob));
      if (want === i && cur === i) { dropHi(); hi = { i, b, a: 0 }; dirty = true; } else b.close();
    } catch { /* stays on the 1920 picture */ }
    if (want === i) want = -1;
  }

  /* ---- drawing ---- */
  const wall = document.createElement('canvas'); wall.width = 8; wall.height = 1;
  const wctx = wall.getContext('2d', { willReadFrequently: true })!;
  function put(im: ImageBitmap, scale: number, alpha: number) {
    const W = cv.width, H = cv.height;
    // On narrow screens the opening shot sits lower and smaller; plain wall fills the space above it.
    const drop = 0.27 * state.lift;
    const s = Math.max(W / im.width, (H * (1 - drop)) / im.height);
    const w = im.width * s, h = im.height * s, x = (W - w) / 2, y = drop > 0.001 ? H - h : (H - h) / 2;
    // The camera zooms on the door; the closing drift holds the top so the tower stays in view.
    const z = scale * state.zoom, Y = y + h * 0.55 * (1 - scale) * state.zoom;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, W / 2 + (x - W / 2) * z, Y, w * z, h * z);
    ctx.globalAlpha = 1;
    return Y;
  }
  function near(i: number) {
    for (let d = 0; d < N; d++) { if (ready.has(i - d)) return i - d; if (ready.has(i + d)) return i + d; }
    return -1;
  }
  function draw() {
    const i = Math.min(N - 1, Math.floor(cur + 1e-4)), t = Math.max(0, cur - i);
    const a = ready.get(i), b = ready.get(i + 1);
    let im = a, top: number;
    ctx.imageSmoothingQuality = 'high';
    if (a && b && t > 0.001) {
      // Move the camera between two pictures instead of jumping from one to the next.
      const z = ZOOM[i] ?? 1;
      top = put(a, z ** t, 1); put(b, z ** (t - 1), t);
    } else {
      const k = near(Math.round(cur)); if (k < 0) return;
      im = ready.get(k)!; top = put(im, 1, 1);
    }
    if (hi && cur === hi.i) put(hi.b, 1, hi.a);
    if (top > 0) {
      wctx.drawImage(im!, 0, 0, im!.width, Math.round(im!.height * 0.014), 0, 0, 8, 1);
      const px = wctx.getImageData(0, 0, 8, 1).data, avg = (c: number) => { let t = 0; for (let k = c; k < 32; k += 4) t += px[k]; return Math.round(t / 8); };
      const r = avg(0), g = avg(1), bl = avg(2), f = Math.min(40, top);
      const grad = ctx.createLinearGradient(0, top, 0, top + f);
      grad.addColorStop(0, `rgb(${r},${g},${bl})`); grad.addColorStop(1, `rgba(${r},${g},${bl},0)`);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, cv.width, top + f);
    }
  }
  function size() {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    dropHi(); dirty = true;
  }
  addEventListener('resize', size); size();

  /* ---- one loop: follow the scroll, then settle on a whole picture and sharpen it ---- */
  let lastP = -1, still = 0, look = '';
  gsap.ticker.add((_t, dt) => {
    const k = clamp(state.p, 0, 1) * 100, j = Math.min(99, Math.floor(k));
    let goal = (PATH[j] + (PATH[j + 1] - PATH[j]) * (k - j)) / STEP;
    still = state.p === lastP ? still + dt : 0; lastP = state.p;
    if (still > 90) goal = Math.round(goal);
    const was = cur;
    if (goal !== cur) {
      way = goal > cur ? 1 : -1;
      cur += (goal - cur) * (1 - Math.exp(-dt / 70));
      if (Math.abs(goal - cur) < 0.004) cur = goal;
      if (Math.round(cur) !== Math.round(was)) decode();
      dirty = true;
    }
    if (hi && hi.i !== cur) dropHi();
    if (hi && hi.a < 1) { hi.a = Math.min(1, hi.a + dt / 180); dirty = true; }
    if (useHi && still > 150 && cur === goal) sharpen(cur);
    const now = `${state.zoom}|${state.lift}`;
    if (now !== look) { look = now; dirty = true; }
    if (dirty) { dirty = false; draw(); }
  });

  const q = gsap.utils.selector(root);
  const vw = () => innerWidth, vh = () => innerHeight;
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true },
  });
  // The camera moves from the first pixel of scroll to the last. The doorway is at 42, open air from 72.
  tl.to(state, { p: 1, duration: 100 }, 0)
    .to(state, { lift: 0, duration: 22, ease: 'sine.inOut' }, 2)
    .to(state, { zoom: 1.09, duration: 32, ease: 'sine.in' }, 68)
    .to(q('.film__bar i'), { scaleX: 1, duration: 100 }, 0);

  // OPEN / DUBAI are pushed off either side by the camera.
  tl.to(q('.split--open .l'), { x: () => -0.62 * vw(), scale: 1.5, transformOrigin: '100% 60%', duration: 24, ease: 'power1.in' }, 0)
    .to(q('.split--open .r'), { x: () => 0.62 * vw(), scale: 1.5, transformOrigin: '0% 60%', duration: 24, ease: 'power1.in' }, 0)
    .to(q('.split--open'), { autoAlpha: 0, duration: 4 }, 20)
    .to(q('.card--intro'), { y: 60, autoAlpha: 0, duration: 6 }, 3)
    .to(q('.cue'), { autoAlpha: 0, duration: 3 }, 1);

  // Tax slips come out of the letterbox and fly past the camera.
  q('.slip').forEach((el, i) => {
    const s = el as HTMLElement, dx = +s.dataset.x!, dy = +s.dataset.y!, r = +s.dataset.r!;
    const at = 7 + i * 5;
    tl.fromTo(s, { scale: 0.12, x: 0, y: () => 0.04 * vh(), rotation: 0, autoAlpha: 0 },
      { x: () => dx * (narrow ? 0.22 : 0.27) * vw(), y: () => dy * vh() * 0.8, scale: 1, rotation: r, duration: 9, ease: 'power2.out' }, at)
      .to(s, { autoAlpha: 1, duration: 1.5 }, at)
      .to(s, { x: () => dx * 0.95 * vw(), y: () => dy * vh() * 1.5, scale: 1.9, rotation: r * 2.4, duration: 9, ease: 'power2.in' }, at + 9)
      .to(s, { autoAlpha: 0, duration: 2 }, at + 16);
  });

  tl.fromTo(q('.split--same'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 3 }, 36)
    .fromTo(q('.split--same .l'), { x: () => -0.12 * vw() }, { x: 0, duration: 6, ease: 'power2.out' }, 36)
    .fromTo(q('.split--same .r'), { x: () => 0.12 * vw() }, { x: 0, duration: 6, ease: 'power2.out' }, 36)
    .to(q('.split--same .l'), { x: () => -0.6 * vw(), scale: 1.4, duration: 10, ease: 'power2.in' }, 47)
    .to(q('.split--same .r'), { x: () => 0.6 * vw(), scale: 1.4, duration: 10, ease: 'power2.in' }, 47)
    .to(q('.split--same'), { autoAlpha: 0, duration: 3 }, 54);

  tl.fromTo(q('.split--set'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 4 }, 72)
    .fromTo(q('.split--set b'), { y: () => 0.14 * vh() }, { y: 0, duration: 9, stagger: 1.5, ease: 'power3.out' }, 72);
  const from = [[-0.5, 0.35, -14], [-0.25, 0.6, 9], [0.25, 0.6, -9], [0.5, 0.35, 14]];
  q('.gains li').forEach((el, i) => {
    const [x, y, r] = from[i];
    tl.fromTo(el, { x: () => x * vw(), y: () => y * vh(), rotation: r, scale: 1.5, autoAlpha: 0 },
      { x: 0, y: 0, rotation: 0, scale: 1, autoAlpha: 1, duration: 10, ease: 'power3.out' }, 77 + i * 2.5);
  });
}
