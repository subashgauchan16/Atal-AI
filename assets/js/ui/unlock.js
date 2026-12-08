// The unlock moment. A passport page rises, the stamp comes down and lands with a small shake (and a
// haptic tick where the phone has one), then the earned card lifts off the page, turns once in 3D and
// settles, and its privileges appear. Everything that moves is transform or opacity, so Safari runs it
// on the compositor. With reduced motion it shows the end state at once.
import { esc, icon } from '../lib/dom.js';
import { cardHTML } from './cardart.js';
import { stampSVG, haptic } from './stamp.js';
import { reducedMotion } from './spring.js';
import { placeName, kindOf, countryBy, chosen, choose, PRIVILEGE_NOTE } from '../services/rewards.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Plays the sequence for an earned design; resolves when it is closed. */
export function playUnlock({ design, place = '' }) {
  return new Promise((resolve) => {
    const still = reducedMotion(), c = design.col, k = kindOf(c);
    const country = c.kind === 'signature' ? 'sig' : (place && place.length === 2 ? place : countryBy(c.country).id);
    const title = c.kind === 'passport' ? `${placeName(place)} earned` : `${design.name} earned`;
    const perks = c.kind === 'passport' ? c.perks || [] : [];
    const wrap = document.createElement('div');
    wrap.className = 'ul';
    wrap.innerHTML = `<div class="ul-bg" aria-hidden="true"></div>
      <section class="ul-sc" role="dialog" aria-modal="true" aria-labelledby="ulH" tabindex="-1">
        <div class="ul-stage">
          <div class="ul-page" aria-hidden="true"><span class="ul-pk">Resolute Passport</span><span class="ul-pn">${c.kind === 'signature' ? 'Signature' : 'Entries'}</span>
            <div class="ul-stamp">${stampSVG({ place: place || c.id, country, name: c.kind === 'passport' ? placeName(place) : design.name, sub: c.kind === 'passport' ? (place.length === 2 ? 'Heritage' : c.country) : 'Signature', note: c.kind === 'passport' ? 'Card earned' : 'Milestone', size: 170, turn: -8 })}</div>
            <i class="ul-ring"></i></div>
          <div class="ul-card">${cardHTML(design, { label: true })}<i class="ul-sweep" aria-hidden="true"></i></div>
        </div>
        <div class="ul-txt">
          <span class="ul-k">${esc(k.name)}${c.kind === 'passport' ? ` · ${esc(countryBy(c.country).collection)}` : ''}</span>
          <h2 id="ulH">${esc(title)}</h2>
          <p>${c.kind === 'passport' ? `The ${esc(design.name)} card is yours, and a new stamp is in your Passport.` : `The ${esc(design.name)} Signature card is yours.`}</p>
          ${perks.length ? `<ul class="ul-perks">${perks.map((x) => `<li>${icon('check', 's')}<span>${esc(x)}</span></li>`).join('')}</ul><p class="ul-fine">${esc(PRIVILEGE_NOTE)}</p>` : ''}
          <div class="ul-acts">${chosen() === design.id ? '' : '<button class="btn lg gilt" data-use>Use this design</button>'}<a class="btn lg ghost" href="#passport" data-pass>Open Passport</a><button class="btn lg ghost" data-done>Done</button></div>
        </div>
      </section>`;
    document.body.appendChild(wrap);
    document.documentElement.classList.add('cst-open');
    const $ = (s) => wrap.querySelector(s);
    const close = () => {
      const end = () => { wrap.remove(); if (!document.querySelector('.cst')) document.documentElement.classList.remove('cst-open'); resolve(); };
      if (still) { end(); return; }
      wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).finished.then(end, end);
    };
    wrap.addEventListener('click', (e) => {
      if (e.target.closest('[data-use]')) { choose(design.id); e.target.closest('[data-use]').replaceWith(Object.assign(document.createElement('span'), { className: 'btn lg ghost cst-inuse', innerHTML: `${icon('check', 's')}Your card design` })); return; }
      if (e.target.closest('[data-pass]')) { close(); return; }
      if (e.target.closest('[data-done]')) close();
    });
    const key = (e) => { if (e.key === 'Escape') { removeEventListener('keydown', key, true); close(); } };
    addEventListener('keydown', key, true);
    $('.ul-sc').focus({ preventScroll: true });
    if (still) { wrap.classList.add('ul-end'); return; }

    (async () => {
      const page = $('.ul-page'), stamp = $('.ul-stamp'), card = $('.ul-card'), txt = $('.ul-txt');
      $('.ul-bg').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, fill: 'both' });
      card.style.opacity = '0'; txt.style.opacity = '0'; stamp.style.opacity = '0';
      await page.animate([{ transform: 'translateY(70px) rotateX(18deg) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' }).finished;
      await wait(140);
      // the stamp comes down, lands, and the page gives a little
      stamp.style.opacity = '';
      await stamp.animate([{ transform: 'translateY(-60px) scale(2.5) rotate(-22deg)', opacity: 0 }, { transform: 'translateY(0) scale(.94) rotate(-6deg)', opacity: 1, offset: 0.78 }, { transform: 'scale(1) rotate(0deg)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.55,0,.9,.5)', fill: 'both' }).finished;
      haptic();
      page.animate([{ transform: 'none' }, { transform: 'translate(2px, 4px) scale(.992)' }, { transform: 'translate(-2px, -1px)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      $('.ul-ring').animate([{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 0.55 }, { transform: 'translate(-50%,-50%) scale(1.7)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
      await wait(620);
      // the card lifts off the page and turns once
      page.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(46px) scale(.9)', opacity: 0.18 }], { duration: 700, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
      card.style.opacity = '';
      card.animate([{ transform: 'translateY(70px) scale(.42) rotateX(70deg)', opacity: 0 }, { transform: 'translateY(-14px) scale(1.04) rotateX(0deg)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' });
      card.querySelector('.vc-in')?.animate([{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }], { duration: 1150, easing: 'cubic-bezier(.3,.7,.2,1)' });
      $('.ul-sweep').animate([{ transform: 'translateX(-130%) skewX(-14deg)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'translateX(330%) skewX(-14deg)', opacity: 0 }], { duration: 1200, delay: 650, easing: 'ease-in-out', fill: 'both' });
      await wait(820);
      txt.style.opacity = '';
      txt.querySelectorAll(':scope > *, .ul-perks li').forEach((el, j) => el.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: j * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    })();
  });
}
