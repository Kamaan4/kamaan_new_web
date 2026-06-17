/**
 * Single GSAP + ScrollTrigger entry point so lazy-loaded motion chunks share one instance.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

let registered = false;

export function ensureGsapPlugins() {
  if (registered) return;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.defaults({ pinReparent: false });
  registered = true;
}

ensureGsapPlugins();

export { gsap, ScrollTrigger };
