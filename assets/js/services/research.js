// Research runs. Owns streaming state so an answer keeps going while you move around
// the app; the chat view subscribes to updates for the conversation it shows.
import { state, emit, uid, log, convById, agentById } from '../state.js';
import { runResearch } from './ai-service.js';
import { byId, fmtPx } from './market.js';
import { toast } from '../lib/dom.js';
import { record } from './usage.js';

const listeners = new Set();
export const onRun = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const tell = (cid, ev, m) => listeners.forEach((fn) => fn(cid, ev, m));

export function newConversation(text) {
  const c = { id: uid('n'), title: text.length > 60 ? text.slice(0, 58) + '…' : text, updated: new Date(), saved: false, msgs: [], fresh: true };
  state.convs.unshift(c);
  return c;
}

export function ask(cid, text, atts = [], { reuse = false } = {}) {
  const c = convById(cid);
  if (!c || state.streaming) return;
  const cp = state.composer;
  if (!reuse) c.msgs.push({ id: uid('u'), role: 'user', text, atts, at: new Date() });
  const run = 'run_' + Math.random().toString(36).slice(2, 8);
  const agent = agentById(cp.agent);
  const m = { id: uid('a'), role: 'ai', status: 'streaming', blocks: [], steps: [], step: 0, meta: { model: cp.model, agent: agent.id, effort: cp.effort, think: cp.think, risk: cp.risk, run, sources: [], checks: [], follow: [] } };
  c.msgs.push(m);
  c.updated = new Date();
  const controller = new AbortController();
  state.streaming = { cid, mid: m.id, controller };
  emit('streaming');
  tell(cid, { type: 'new' }, m);
  log({ run, level: 'info', title: 'Request received', detail: `${agent.name} · ${cp.effort} effort${cp.think ? ' · thinking' : ''}` });
  const t0 = performance.now();

  runResearch(text, { ...cp, agentObj: agent, attachments: atts, fail: state.fail }, {
    signal: controller.signal,
    onEvent(ev) {
      if (ev.type === 'start') m.steps = ev.steps;
      if (ev.type === 'step') { m.step = ev.index; log({ run, level: 'info', title: m.steps[ev.index], detail: 'Stage started' }); }
      if (ev.type === 'steps-done') { m.stepsDone = true; m.thinkMs = ev.ms; }
      if (ev.type === 'block') m.blocks.push(ev.block);
      if (ev.type === 'token') m.blocks[m.blocks.length - 1].text = ev.text;
      if (ev.type === 'check') m.meta.check = { figures: ev.figures, matched: ev.matched };
      if (ev.type === 'done') {
        Object.assign(m.meta, ev.meta, { at: new Date() });
        m.meta.credits = record(m.meta.model, ev.tokens);
        m.status = 'done';
        if (c.fresh) { c.title = ev.meta.title; c.fresh = false; }
        c.updated = new Date();
        state.streaming = null;
        if (ev.meta.alert) {
          const a = ev.meta.alert;
          state.alerts.push({ id: uid('al'), inst: a.id, level: a.level, dir: a.dir, at: new Date() });
          log({ run, level: 'ok', title: 'Alert created', detail: `${byId[a.id].name} ${a.dir} ${fmtPx(byId[a.id], a.level)}` });
        }
        const fails = ev.meta.checks.filter((k) => k.status === 'fail').length;
        log({ run, level: fails ? 'err' : 'ok', title: 'Answer delivered', detail: `${m.blocks.length} blocks in ${((performance.now() - t0) / 1000).toFixed(1)} s · ${ev.meta.checks.filter((k) => k.status === 'pass').length} checks passed` });
        emit('streaming');
        if (state.route.name !== 'chat' || state.route.arg !== cid) toast(`Answer ready: ${c.title}`);
      }
      if (ev.type === 'error') {
        m.status = 'error'; m.error = ev; m.meta.at = new Date(); m.meta.durationMs = Math.round(performance.now() - t0);
        state.streaming = null;
        log({ run, level: 'err', title: 'Run failed: ' + ev.code, detail: ev.message, fix: ev.fix });
        emit('streaming');
      }
      tell(cid, ev, m);
    },
  }).catch((err) => {
    const stopped = err.name === 'AbortError';
    if (!stopped) console.error(err);
    m.status = stopped ? 'stopped' : 'error';
    if (!stopped) m.error = { message: 'Something went wrong while answering.', fix: 'Try again. If it keeps happening, open Diagnostics.' };
    m.meta.at = new Date(); m.meta.durationMs = Math.round(performance.now() - t0);
    state.streaming = null;
    log({ run, level: 'warn', title: stopped ? 'Stopped by you' : 'Unexpected error', detail: stopped ? 'Partial answer kept and marked unchecked' : String(err.message) });
    emit('streaming');
    tell(cid, { type: stopped ? 'stopped' : 'error' }, m);
  });
}

export function stop() { if (state.streaming) { state.streaming.controller.abort(); return true; } return false; }

/** Start research from anywhere: makes a conversation and opens it. */
export function startResearch(text, atts = []) {
  if (state.streaming) { toast('Wait for the current answer, or press Esc to stop it', 'err'); return; }
  const c = newConversation(text);
  location.hash = 'c-' + c.id;
  setTimeout(() => ask(c.id, text, atts), 30);
}
