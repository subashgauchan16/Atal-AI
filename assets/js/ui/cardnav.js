// The card travels with you. Going from Home to the card screen, or between the card screen and the
// design studio, the same card moves and resizes into its new place instead of one screen replacing
// another. It uses the browser's shared-element (view) transition, as the daily brief already does;
// where that is missing, or motion is reduced, the screen simply changes.
import { reducedMotion } from './spring.js';

const NAME = 'card-hero';

/**
 * @param {string} hash    where to go, e.g. '#cards'
 * @param {Element|null} from  the .vc that is leaving
 * @param {string} to      selector for the .vc that takes its place on the next screen
 */
export function goWithCard(hash, from, to) {
  if (location.hash === hash) return;
  const go = () => { location.hash = hash; };
  if (!from || !document.startViewTransition || reducedMotion()) { go(); return; }
  from.style.viewTransitionName = NAME;
  const vt = document.startViewTransition(() => new Promise((done) => {
    // The router listens for hashchange and registered first, so by the time this runs the new screen
    // is in place. The timeout is a guard: a transition must never leave the page waiting.
    const t = setTimeout(done, 500);
    addEventListener('hashchange', () => {
      clearTimeout(t);
      if (from.isConnected) from.style.viewTransitionName = '';
      const el = document.querySelector(to); if (el) el.style.viewTransitionName = NAME;
      done();
    }, { once: true });
    go();
  }));
  vt.finished.finally(() => { const el = document.querySelector(to); if (el) el.style.viewTransitionName = ''; if (from.isConnected) from.style.viewTransitionName = ''; });
}
