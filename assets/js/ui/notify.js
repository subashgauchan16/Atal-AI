// Notifications: things that actually happened in this browser. Price alerts that fired, payment
// requests still open, and demo payments recorded. Nothing here is pushed from a server.
import { esc, icon, store } from '../lib/dom.js';
import { state } from '../state.js';
import { byId, fmtPx } from '../services/market.js';
import { activity, gbpP } from '../services/payments.js';
import { openSheet } from './sheet.js';

const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };

export function notifications() {
  const out = [];
  for (const a of state.alerts.filter((x) => x.fired)) {
    const i = byId[a.inst];
    out.push({ at: +new Date(a.fired) || 0, icon: 'bell', title: `${i?.name || a.inst} ${a.dir} ${i ? fmtPx(i, a.level) : a.level}`, sub: 'Price alert fired · simulated feed', href: '#alerts' });
  }
  for (const r of activity().slice(0, 12)) {
    if (r.kind === 'request') out.push({ at: r.at, icon: 'request', title: `Request for ${gbpP(r.pence)}${r.from ? ` from ${r.from}` : ''}`, sub: r.status === 'open' ? 'Open · not received' : 'Cancelled', href: '#payments' });
    else out.push({ at: r.at, icon: r.kind === 'add' ? 'addm' : 'send', title: r.kind === 'add' ? `Demo top-up of ${gbpP(r.pence)}` : `Demo payment of ${gbpP(r.pence)} to ${r.name}`, sub: 'Demo · no money moved', href: '#payments' });
  }
  return out.sort((a, b) => b.at - a.at);
}
export const unseen = () => { const seen = store.get('notifseen', 0); return notifications().filter((n) => n.at > seen).length; };

export function openNotifications(onSeen) {
  const list = notifications();
  store.set('notifseen', Date.now());
  openSheet({
    label: 'Notifications', cls: 'shs-nt',
    html: `<div class="nt"><h2 tabindex="-1" data-sh-focus>Notifications</h2>
      ${list.length ? `<div class="nt-l">${list.map((n) => `<a class="nt-r" href="${n.href}" data-sh-close><span class="nt-i">${icon(n.icon)}</span><span class="nt-t"><b>${esc(n.title)}</b><small>${esc(n.sub)}</small></span><small class="nt-ago">${ago(n.at)}</small></a>`).join('')}</div>`
        : `<div class="empty-s"><span class="empty-i">${icon('bell')}</span><b>Nothing new</b><p>Fired price alerts, payment requests and demo payments will show here.</p></div>`}
      <p class="fl-help">Notifications come from this browser only. Push and email notifications are planned.</p></div>`,
  });
  onSeen?.();
}
