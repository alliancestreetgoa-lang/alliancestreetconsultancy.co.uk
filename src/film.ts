import gsap from 'gsap';
import { FRAMES as N, GROUP, DESKTOP, PHONE } from './film-data';

export function initFilm() {
  const root = document.querySelector<HTMLElement>('.film')!;
  const cv = root.querySelector('canvas')!, ctx = cv.getContext('2d')!;
  const small = matchMedia('(max-width: 599px)').matches;  // phones get the light portrait frames
  const narrow = matchMedia('(max-width: 899px)').matches; // stacked words, door sits lower
  const dir = import.meta.env.BASE_URL + 'film/v3/';
  const saver = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  const name = (i: number) => String(i).padStart(3, '0') + '.webp';
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const state = { p: 0, zoom: 1, lift: narrow ? 1 : 0 };

  /* ---- pictures: one compact video file, read frame by frame. Key pictures arrive first, so any point is reachable early. ---- */
  const ready = new Map<number, ImageBitmap>();
  const KEYS = Math.ceil(N / GROUP), REACH = small ? 1 : 2; // groups kept either side of the camera
  let cur = 0, way = 1, speed = 0, dirty = true;
  const data: (Uint8Array | undefined)[] = new Array(N);
  const layout: number[] = [];
  for (const s of [16, 8, 4, 2, 1]) for (let k = 0; k < KEYS; k += s) if (!layout.includes(k * GROUP)) layout.push(k * GROUP);
  for (let i = 0; i < N; i++) if (i % GROUP) layout.push(i);

  let decoder: VideoDecoder | undefined, working = false, failed = false;
  const group = (i: number) => Math.floor(i / GROUP);
  function tidy() {
    const g = group(cur);
    for (const [i, b] of ready) if (Math.abs(group(i) - g) > REACH && i % (GROUP * 8)) { b.close(); ready.delete(i); }
  }
  // The next job is the group nearest the camera that is not decoded yet. A very fast scroll takes key pictures only.
  function job(): number[] | undefined {
    const g = group(cur), list = [g, g + way, g - way]; if (REACH > 1) list.push(g + 2 * way);
    const fast = speed > GROUP;
    for (const k of list) {
      if (k < 0 || k >= KEYS || !data[k * GROUP]) continue;
      const all: number[] = [];
      for (let i = k * GROUP; i < Math.min(N, (k + 1) * GROUP) && data[i]; i++) { all.push(i); if (fast) break; }
      if (all.some(i => !ready.has(i))) return all;
    }
    for (let i = 0; i < N; i += GROUP * 8) if (data[i] && !ready.has(i)) return [i];
  }
  async function work() {
    if (working || failed || !decoder) return;
    working = true;
    try {
      for (let list = job(); list; list = job()) {
        for (const i of list) decoder.decode(new EncodedVideoChunk({ type: i % GROUP ? 'delta' : 'key', timestamp: i * 1000, data: data[i]! }));
        await decoder.flush();
        await Promise.all(making); making.length = 0;
        tidy();
      }
    } catch { fallback(); }
    working = false;
  }
  const making: Promise<void>[] = [];
  function keep(i: number, src: ImageBitmapSource, close?: () => void) {
    return createImageBitmap(src).then(b => { ready.get(i)?.close(); ready.set(i, b); if (Math.abs(i - cur) < GROUP * 8) dirty = true; }, () => {}).finally(() => close?.());
  }

  // Browsers that cannot read the video file get the same film as separate pictures, one in three.
  const files: (Blob | undefined)[] = new Array(N), busy = new Set<number>();
  function decodeFiles() {
    const c = Math.round(cur / 3);
    for (const [i, b] of ready) if (i % 48 && Math.abs(i / 3 - c) > 12) { b.close(); ready.delete(i); }
    const list = [c]; for (let k = 1; k <= 10; k++) list.push(c + k * way, c - k * way); for (let k = 0; k < N / 3; k += 16) list.push(k);
    for (const k of list) {
      const i = k * 3; if (busy.size >= 4) return;
      if (i < 0 || i >= N || ready.has(i) || busy.has(i) || !files[i]) continue;
      busy.add(i); keep(i, files[i]!).finally(() => { busy.delete(i); decodeFiles(); });
    }
  }
  function fallback() {
    if (failed) return; failed = true;
    const order: number[] = [];
    for (const s of saver ? [48, 24, 12] : [48, 24, 12, 6, 3]) for (let i = 0; i < N; i += s) if (!order.includes(i)) order.push(i);
    let next = 0;
    const pull = async (): Promise<void> => {
      const i = order[next++]; if (i === undefined) return;
      try { const r = await fetch(`${dir}${small ? 'm' : 'd'}/${name(i)}`); if (r.ok) { files[i] = await r.blob(); decodeFiles(); } } catch { /* bridged by its neighbours */ }
      return pull();
    };
    for (let k = 0; k < 6; k++) pull();
  }
  const wake = () => { if (failed) decodeFiles(); else work(); };

  async function start() {
    const film = small ? PHONE : DESKTOP;
    try {
      if (saver || typeof VideoDecoder === 'undefined') return fallback();
      const config: VideoDecoderConfig = { codec: film.codec, codedWidth: small ? 1080 : 1920, codedHeight: small ? 1536 : 1086, optimizeForLatency: true };
      if (!(await VideoDecoder.isConfigSupported(config)).supported) return fallback();
      decoder = new VideoDecoder({ output: f => { making.push(keep(Math.round(f.timestamp / 1000), f, () => f.close())); }, error: fallback });
      decoder.configure(config);
      const res = await fetch(`${dir}${small ? 'm' : 'd'}.bin`); if (!res.ok || !res.body) return fallback();
      const reader = res.body.getReader();
      let at = 0, buf = new Uint8Array(film.sizes[layout[0]]), fill = 0;
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        for (let o = 0; o < value.length;) {
          const n = Math.min(buf.length - fill, value.length - o);
          buf.set(value.subarray(o, o + n), fill); fill += n; o += n;
          if (fill === buf.length) { data[layout[at++]] = buf; if (at === N) break; buf = new Uint8Array(film.sizes[layout[at]]); fill = 0; }
        }
        work();
      }
    } catch { fallback(); }
  }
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
      const blob = await (await fetch(`${dir}k/${name(i)}`)).blob();
      const w = Math.round(clamp(Math.max(cv.width, cv.height * 1.768) * state.zoom, 1920, 3818));
      const b = await createImageBitmap(blob, { resizeWidth: w, resizeQuality: 'high' }).catch(() => createImageBitmap(blob));
      if (want === i && cur === i) { dropHi(); hi = { i, b, a: 0 }; dirty = true; } else b.close();
    } catch { /* stays on the 1920 picture */ }
    if (want === i) want = -1;
  }

  /* ---- drawing ---- */
  const wall = document.createElement('canvas'); wall.width = 8; wall.height = 1;
  const wctx = wall.getContext('2d', { willReadFrequently: true })!;
  function put(im: ImageBitmap, alpha: number) {
    const W = cv.width, H = cv.height;
    // On narrow screens the opening shot sits lower and smaller; plain wall fills the space above it.
    const drop = 0.27 * state.lift;
    const s = Math.max(W / im.width, (H * (1 - drop)) / im.height);
    const w = im.width * s, h = im.height * s, x = (W - w) / 2, y = drop > 0.001 ? H - h : (H - h) / 2;
    // The camera zooms on the door; the closing drift holds the top so the tower stays in view.
    const z = state.zoom, Y = y;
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
    // The pictures either side of the camera: next to each other normally, further apart while the film loads.
    let i = Math.min(N - 1, Math.floor(cur + 1e-4)), j = i + 1;
    while (i > cur - GROUP && !ready.has(i)) i--;
    while (j < cur + GROUP && !ready.has(j)) j++;
    const a = ready.get(i), b = ready.get(j), t = clamp((cur - i) / (j - i), 0, 1);
    let im = a, top: number;
    ctx.imageSmoothingQuality = 'high';
    if (a && t <= 0.001) top = put(a, 1);
    else if (a && b) {
      // Neighbouring pictures are a few pixels apart, so a soft mix gives the steps in between.
      top = put(a, 1); put(b, t);
    } else {
      const k = near(Math.round(cur)); if (k < 0) return;
      im = ready.get(k)!; top = put(im, 1);
    }
    if (hi && cur === hi.i) put(hi.b, hi.a);
    if (top > 0) {
      // Plain wall only: the far left and right, clear of the arch and its dark window.
      const sw = Math.round(im!.width * 0.08), sh = Math.round(im!.height * 0.014);
      wctx.drawImage(im!, 0, 0, sw, sh, 0, 0, 4, 1); wctx.drawImage(im!, im!.width - sw, 0, sw, sh, 4, 0, 4, 1);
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
    let goal = clamp(state.p, 0, 1) * (N - 1); // the film itself is evenly paced, so scroll maps straight onto it
    still = state.p === lastP ? still + dt : 0; lastP = state.p;
    if (still > 90) goal = Math.min(N - 2, Math.round(goal / 2) * 2); // 4K stills exist for every second picture
    const was = cur;
    if (goal !== cur) {
      way = goal > cur ? 1 : -1;
      cur += (goal - cur) * (1 - Math.exp(-dt / 70));
      if (Math.abs(goal - cur) < 0.004) cur = goal;
      speed = Math.abs(cur - was);
      if (Math.round(cur) !== Math.round(was)) wake();
      dirty = true;
    }
    else if (speed) { speed = 0; wake(); }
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
  // The camera moves from the first pixel of scroll to the last. The door is open at 34, open air from 79.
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

  tl.fromTo(q('.split--set'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 4 }, 77)
    .fromTo(q('.split--set b'), { y: () => 0.14 * vh() }, { y: 0, duration: 9, stagger: 1.5, ease: 'power3.out' }, 77);
  const from = [[-0.5, 0.35, -14], [-0.25, 0.6, 9], [0.25, 0.6, -9], [0.5, 0.35, 14]];
  q('.gains li').forEach((el, i) => {
    const [x, y, r] = from[i];
    tl.fromTo(el, { x: () => x * vw(), y: () => y * vh(), rotation: r, scale: 1.5, autoAlpha: 0 },
      { x: 0, y: 0, rotation: 0, scale: 1, autoAlpha: 1, duration: 9, ease: 'power3.out' }, 81 + i * 2.2);
  });
}
