import '@fontsource/archivo-black';
import '@fontsource-variable/manrope';
import '@fontsource-variable/inter';
import '@fontsource/courier-prime';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { tagBooking } from './book';
import { initFilm, tall } from './film';
import { initCoins, initCalc, initFollows, initRows, initRoute, initRouteReveal, initFacts, initReveals, initKnock, drawMap } from './sections';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

tagBooking();
initCalc();
drawMap();
initCoins(calm);

if (!calm) {
  const lenis = new Lenis({ anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  initFilm();
  // Turning a phone or tablet needs the other film and layout, so the page starts again at the same place.
  // The place is noted each time the scroll rests, because by the time a turn is reported the page has already moved.
  const shape = tall.matches; let place: [string, number] | undefined, rest = 0;
  const note = () => {
    if (tall.matches !== shape) return;
    const e = [...document.querySelectorAll<HTMLElement>('main > section')].find(s => s.getBoundingClientRect().bottom > 1);
    place = e && [e.className, -e.getBoundingClientRect().top / e.offsetHeight];
  };
  addEventListener('scroll', () => { clearTimeout(rest); rest = window.setTimeout(note, 120); }, { passive: true });
  tall.addEventListener('change', () => {
    sessionStorage.setItem('at', JSON.stringify([...(place ?? ['', 0]), document.querySelector<HTMLInputElement>('#p')!.value]));
    history.scrollRestoration = 'manual';
    location.reload();
  });
  initFollows();
  initRows();
  initRoute();
  initRouteReveal();
  initFacts();
  initReveals();
  initKnock();
}
document.fonts.ready.then(() => {
  ScrollTrigger.refresh();
  const at = sessionStorage.getItem('at'); if (!at) return;
  sessionStorage.removeItem('at'); history.scrollRestoration = 'manual';
  const [name, part, profit] = JSON.parse(at), p = document.querySelector<HTMLInputElement>('#p')!;
  p.value = profit; p.dispatchEvent(new Event('input'));
  const e = name && document.querySelector<HTMLElement>('main > .' + name.split(' ')[0]);
  const go = () => { if (e) scrollTo({ top: e.getBoundingClientRect().top + scrollY + part * e.offsetHeight, behavior: 'instant' }); };
  go();
  // Once more when everything has loaded and been measured; only then may the browser remember positions itself again.
  const last = () => setTimeout(() => { ScrollTrigger.refresh(); go(); history.scrollRestoration = 'auto'; }, 60);
  if (document.readyState === 'complete') last(); else addEventListener('load', last, { once: true });
});
// Opening a question changes the page height, so later scroll scenes are measured again.
document.querySelectorAll('.faq details').forEach(d => d.addEventListener('toggle', () => ScrollTrigger.refresh()));
