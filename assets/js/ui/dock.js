// The Resolute dock: Originkit's Magnetic Dock (Resolute copy, components/originkit/
// magnetic-dock-resolute.tsx) as the main navigation on every screen size. It loads after the page,
// so the plain tab bar shows until it is ready and stays if the bundle cannot load.
// Phones: small names under the icons and a gentle swell under the thumb. Wider screens: hover
// tips and the full swell, beside the sidebar.
import { openRequests } from '../services/payments.js';
import { mountOk } from './originkit.js';

const TAB_OF = { insights: 'home', cashflow: 'home', money: 'home', alerts: 'home', markets: 'invest', asset: 'invest', forecasts: 'invest', cards: 'rewards', passport: 'rewards', chat: 'ai', library: 'ai' };
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TABS = [
  ['home', 'Home', svg('<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>')],
  ['invest', 'Invest', svg('<path d="M4 20V11M9.5 20V5M15 20v-6M20.5 20V9"/>')],
  ['payments', 'Payments', svg('<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>')],
  ['rewards', 'Rewards', svg('<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z"/>')],
  ['ai', 'Ask', svg('<text x="12" y="17" text-anchor="middle" font-size="14" font-weight="800" fill="currentColor" stroke="none" font-family="Red Hat Display, system-ui, sans-serif">R</text>')],
];
const phone = matchMedia('(max-width: 900px)');
let dock = null, host = null, loading = false, route = 'home';

function props() {
  const cur = TAB_OF[route] || route, n = openRequests().length;
  const items = TABS.map(([id, label, icon]) => ({ label, icon: 'home', svg: icon, badge: id === 'payments' ? n : 0 }));
  const size = phone.matches
    ? { iconSize: 40, gap: 14, padding: 10, barHeight: 58, maxScale: 1.28, distance: 90, names: true, showLabels: false }
    : { iconSize: 46, gap: 10, padding: 11, barHeight: 68, maxScale: 1.5, distance: 140, names: false, showLabels: true };
  return { items, active: TABS.findIndex(([id]) => id === cur), compact: true, variant: 'glass', transparent: false, defaultActive: 0, scale: 100,
    font: { fontFamily: 'Red Hat Display', fontWeight: 600, fontSize: 12.5 }, textColor: '#F3E7CF',
    onSelect: (i) => { const h = `#${TABS[i][0]}`; if (location.hash !== h) location.hash = h; }, ...size };
}

/** Call on every route change. */
export function syncDock(name) {
  route = name;
  if (dock) { dock.update(props()); return; }
  if (loading) return;
  loading = true;
  host = document.createElement('div');
  host.id = 'dock';
  document.body.appendChild(host);
  // The plain tab bar shows until the dock is ready; the dock loads once the page is idle, so it never
  // holds up the first screen.
  const go = () => mountOk('dock', host, props()).then((h) => {
    if (!h) { host.remove(); loading = false; return; }
    dock = h;
    document.documentElement.classList.add('has-dock');
    phone.addEventListener('change', () => dock.update(props()));
  });
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 300);
}
