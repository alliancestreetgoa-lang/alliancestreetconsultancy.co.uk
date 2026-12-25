import '@fontsource/archivo-black';
import '@fontsource-variable/manrope';
import '@fontsource-variable/inter';
import '@fontsource/courier-prime';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { tagBooking } from './book';
import { initFilm } from './film';
import { initCoins, initCalc, initFollows, initRows, initRoute, initKnock, drawMap } from './sections';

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
  initFollows();
  initRows();
  initRoute();
  initKnock();
}
document.fonts.ready.then(() => ScrollTrigger.refresh());
// Opening a question changes the page height, so later scroll scenes are measured again.
document.querySelectorAll('.faq details').forEach(d => d.addEventListener('toggle', () => ScrollTrigger.refresh()));
