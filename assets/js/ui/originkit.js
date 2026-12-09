// Loads Originkit components on demand. Each component is its own small module in vendor/ok/ (built
// by tools/build_originkit.sh) sharing one copy of React, so a screen downloads only what it shows,
// and nothing at all until it shows one.
//
// mountOk(name, el, props) resolves to { update(props), unmount() }, or null if the module could not
// load (offline, an old browser): every caller keeps its plain HTML version until a mount succeeds,
// so the screen still works without it.
const loading = new Map();
const live = new Set();
const load = (name) => {
  if (!loading.has(name)) loading.set(name, import(`../vendor/ok/${name}.js`).catch((e) => { loading.delete(name); throw e; }));
  return loading.get(name);
};

/** Unmount components whose host left the page (a re-render, a closed sheet, a route change). */
export function sweepOk() {
  for (const h of live) if (!h.el.isConnected) { try { h.handle.unmount(); } catch { /* already gone */ } live.delete(h); }
}

export async function mountOk(name, el, props = {}) {
  sweepOk();
  try {
    const { mount } = await load(name);
    if (!el.isConnected) return null;
    const handle = mount(el, props);
    live.add({ el, handle });
    return handle;
  } catch { return null; }
}

/** Start downloading a component before it is needed (on idle), so it appears without a wait. */
export function warmOk(...names) {
  const go = () => names.forEach((n) => load(n).catch(() => {}));
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 3000 }); else setTimeout(go, 1200);
}

export const OK_FONT = 'Red Hat Display';
