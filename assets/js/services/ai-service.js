// AI service boundary. The interface only calls `runResearch` and consumes its events.
// Today it streams the scripted engine. To connect the RQ harness (v2 report, section 05), replace the
// body with POST /rqai/ask, then read GET /rqai/runs/{id}/events (Server-Sent Events). The contract:
//   step  {n, what, source, secs}     one per tool call
//   token {text}                      streamed answer text (the full text so far, here)
//   block {kind, ...}                 structured blocks the app renders natively
//   check {figures, matched}          the verifier's result
//   done  {model, tokens, secs, where, meta}
//   error {code, message, fix}
// start, steps-done, pending and block-end are local helpers the app uses to animate the stream.
import { compose, stepsFor } from './engine.js';
import { effortById, rqById, rqLabel } from './sample-data.js';
import { estimateTokens } from './usage.js';

const wait = (ms, signal) => new Promise((res, rej) => {
  const t = setTimeout(res, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); rej(new DOMException('Stopped', 'AbortError')); }, { once: true });
});

// What answers questions right now. The UI shows this, so it must change when a real model is connected:
// kind 'scripted' (templates in this page), 'local' (a model on this machine) or 'hosted' (a server model).
export const ENGINE = { processing: 'In your browser (scripted)', local: false, hosted: false, kind: 'scripted', live: false,
  label: 'Scripted preview', detail: 'No language model is connected. Research answers come from fixed templates over simulated market data; money answers come from fixed rules over the statement in this tab.' };

export async function runResearch(prompt, opts, { onEvent, signal }) {
  // The scripted preview composes the whole answer in one synchronous pass. The operations it lists
  // are the ones compose() performs; they are reported as done, with the real time, not acted out.
  const t0 = performance.now();
  const r = compose(prompt, opts);
  const composeMs = performance.now() - t0;
  // Only operations compose() really performs. Draft comparison and self-review are planned for the
  // RQ models and are not listed, because the preview does not do them.
  const steps = stepsFor(r.intent, 'max').filter((x) => !/review against|compare two drafts|final check/i.test(x));
  onEvent({ type: 'start', steps, title: r.title });
  for (let k = 0; k < steps.length; k++) onEvent({ type: 'step', index: k });
  await wait(60, signal);
  if (opts.fail) {
    onEvent({ type: 'error', code: 'FEED_UNAVAILABLE', message: 'The market feed did not respond.', fix: 'This failure is simulated from Diagnostics. Turn off “Simulate feed failure” there, then retry.' });
    return;
  }
  onEvent({ type: 'steps-done', ms: Math.max(1, Math.round(composeMs)) });
  for (const b of r.blocks) {
    if (b.type === 'text' || b.type === 'verdict') {
      onEvent({ type: 'block', block: { ...b, text: '' }, streaming: true });
      let k = 0;
      while (k < b.text.length) {
        k = Math.min(b.text.length, k + 3 + Math.floor(Math.random() * 5));
        onEvent({ type: 'token', text: b.text.slice(0, k) });
        await wait(15, signal);
      }
      onEvent({ type: 'block-end' });
    } else {
      // Blocks are already computed; a short gap only staggers their entrance (no loading skeleton).
      await wait(60, signal);
      onEvent({ type: 'block', block: b });
    }
  }
  const figs = countFigures(r.blocks);
  onEvent({ type: 'check', figures: figs.total, matched: figs.matched });
  const tokens = estimateTokens(r.blocks) + estimateTokens(prompt);
  onEvent({ type: 'done', model: rqLabel(rqById(opts.model)), tokens, where: 'browser (scripted preview)', meta: { tokens, figures: figs,  title: r.title, sources: r.sources, checks: r.checks, conf: r.conf, intent: r.intent, inst: r.inst, follow: r.follow || [], alert: r.alert, durationMs: Math.round(performance.now() - t0) } });
}

// Every figure that carries a derivation is a figure the verifier traced; calc blocks report their own re-check.
function countFigures(blocks) {
  let total = 0, matched = 0;
  const walk = (v) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    if (v.drv) { total++; matched++; }
    if (v.type === 'calc') { total++; if (v.verified) matched++; }
    for (const k in v) if (k !== 'drv') walk(v[k]);
  };
  walk(blocks);
  return { total, matched };
}
