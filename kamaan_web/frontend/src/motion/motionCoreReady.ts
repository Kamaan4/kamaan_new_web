/**
 * Signals that kamaanMainPage has finished Lenis + ScrollTrigger scrollerProxy setup.
 * Lazy motion modules (e.g. our-works gallery) must wait for this before creating triggers.
 */

let ready = false;
let readyPromise: Promise<void> | null = null;
let resolveReady: (() => void) | null = null;

function getReadyPromise(): Promise<void> {
  if (ready) return Promise.resolve();
  if (!readyPromise) {
    readyPromise = new Promise<void>((resolve) => {
      resolveReady = resolve;
    });
  }
  return readyPromise;
}

export function isMotionCoreReady() {
  return ready;
}

export function markMotionCoreReady() {
  if (ready) return;
  ready = true;
  resolveReady?.();
  resolveReady = null;
  readyPromise = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kamaan:motion-core-ready'));
  }
}

export function resetMotionCoreReady() {
  ready = false;
  readyPromise = null;
  resolveReady = null;
}

export function whenMotionCoreReady(): Promise<void> {
  return getReadyPromise();
}
