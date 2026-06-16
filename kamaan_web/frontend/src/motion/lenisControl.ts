let stopFn: (() => void) | null = null;
let startFn: (() => void) | null = null;

export function registerLenisControl(stop: () => void, start: () => void): void {
  stopFn = stop;
  startFn = start;
}

export function unregisterLenisControl(): void {
  stopFn = null;
  startFn = null;
}

export function stopAppScroll(): void {
  stopFn?.();
}

export function startAppScroll(): void {
  startFn?.();
}
