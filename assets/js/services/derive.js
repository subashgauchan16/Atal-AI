// Derivations: how each figure was made. A derivation records its inputs (with source
// and time), the operation and the formula, so the interface can show the working and
// re-run it independently.

/** Build an input. src: feed | portfolio | assumption | calc | sample */
export const inp = (label, value, display, src, extra = {}) => ({ label, value, display, src, at: new Date(), ...extra });

/** Build a derivation. op names an operation recompute() knows. */
export const drv = (label, value, display, op, inputs, formula, extra = {}) => ({ label, value, display, op, inputs, formula, ...extra });

const OPS = {
  id: (a) => a[0],
  pct: (a) => ((a[0] - a[1]) / a[1]) * 100,
  sum: (a) => a.reduce((s, v) => s + v, 0),
  sub: (a) => a[0] - a[1],
  mul: (a) => a.reduce((s, v) => s * v, 1),
  div: (a) => a[0] / a[1],
  absdiv: (a) => Math.abs(a[0]) / a[1],
  fv: (a) => a[0] * (1 + a[1] / 1200) ** (12 * a[2]) - a[0],
};

/** Re-run a derivation from its inputs. Returns { value, matched, diff } or null if it has no operation. */
export function recompute(d) {
  if (d.values) {
    const v = d.op === 'max' ? Math.max(...d.values) : d.op === 'min' ? Math.min(...d.values) : d.values.reduce((s, x) => s + x, 0) / d.values.length;
    return check(v, d.value);
  }
  const f = OPS[d.op];
  if (!f) return null;
  return check(f(d.inputs.map((i) => i.value)), d.value);
}
function check(v, expected) {
  const diff = Math.abs(v - expected);
  const tol = Math.max(1e-9, Math.abs(expected) * 1e-9);
  return { value: v, matched: diff <= tol || diff < 0.005 && Math.abs(expected) > 1, diff };
}

export const SRC_LABEL = { feed: ['sim', 'Simulated feed'], portfolio: ['', 'Sample portfolio'], assumption: ['est', 'Assumption'], calc: ['ok', 'Computed'], sample: ['', 'Sample value'], user: ['gilt', 'Your input'] };
