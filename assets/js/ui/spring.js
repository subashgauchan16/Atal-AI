// A damped spring for things CSS can't spring: dragged carousels and other values that start moving
// with the finger's velocity. Semi-implicit Euler at a fixed step, so it behaves the same on every
// display refresh rate.
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-reduce-motion');

/** Animate a number to `to`. Returns a cancel function. */
export function springTo({ from, to, v = 0, k = 260, c = 26, onUpdate, onDone }) {
  if (reducedMotion()) { onUpdate(to); onDone?.(); return () => {}; }
  let x = from, raf = 0, last = performance.now(), acc = 0;
  const step = (now) => {
    acc += Math.min(64, now - last) / 1000; last = now;
    while (acc > 1 / 240) { const a = -k * (x - to) - c * v; v += a / 240; x += v / 240; acc -= 1 / 240; }
    onUpdate(x);
    if (Math.abs(x - to) < 0.0005 && Math.abs(v) < 0.005) { onUpdate(to); onDone?.(); return; }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
