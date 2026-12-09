// Ask sheet: the way into Resolute AI from any screen. It slides up with the screen's context (a
// transaction, a demo payment, a market move, Rewards…), offers questions about that context, and
// streams the answer in. Answers come from fixed rules over your own figures (the scripted engine);
// any answer with figures carries a check of those figures against its working.
import { esc, icon, toast } from '../lib/dom.js';
import { fmtHome } from '../services/currency.js';
import { answer } from '../services/quick.js';
import { startResearch } from '../services/research.js';
import { ENGINE } from '../services/ai-service.js';
import { getFlow, catName, loadSample } from '../views/cashflow.js';
import { gbpP } from '../services/payments.js';
import { avatarHTML, setAvatarState } from './avatars.js';
import { card, acts, work } from './quickask.js';
import { moves } from '../views/invest.js';
import { openTxn } from './money.js';
import { openSheet, closeSheet } from './sheet.js';
import { stamps, privileges, passportPublic, DAYS } from '../services/rewards.js';

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-reduce-motion');
const gbp = (n, d = 2) => fmtHome(n, { dp: d }); // the person's own currency

// ── Context questions with their own deterministic answers ───────────────
function txnAnswer(q, r) {
  const f = getFlow(); if (!f || !r) return null;
  const same = f.rows.filter((x) => x.desc === r.desc), total = same.reduce((a, x) => a + x.amt, 0);
  const months = new Set(same.map((x) => x.date.toISOString().slice(0, 7))).size;
  const cat = catName(r.cat), inCat = f.rows.filter((x) => x.cat === r.cat && x.date.toISOString().slice(0, 7) === r.date.toISOString().slice(0, 7)).reduce((a, x) => a + x.amt, 0);
  if (/regular/.test(q)) {
    const reg = months >= 2;
    return { src: 'Your statement', topic: 'Is it regular?', ev: 'computed', text: reg ? `Yes. “${r.desc}” appears in ${months} different months of your statement, ${same.length} times in all.` : `No. “${r.desc}” appears only in one month of your statement, so it doesn’t look like a regular payment.`,
      work: [['Times it appears', `rows with this exact description`, String(same.length)], ['Months it appears in', 'distinct calendar months', String(months)]] };
  }
  return { src: 'Your statement', topic: 'This transaction', ev: 'computed',
    text: `This is a ${cat.toLowerCase()} ${r.amt < 0 ? 'payment' : 'credit'} of ${gbp(Math.abs(r.amt))} on ${r.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. The same description appears ${same.length} time${same.length === 1 ? '' : 's'} in your statement, ${gbp(Math.abs(total))} in total. ${cat} came to ${gbp(Math.abs(inCat))} that month.`,
    card: { type: 'list', rows: [['This transaction', gbp(Math.abs(r.amt))], ['Same description, all months', gbp(Math.abs(total))], [`${cat}, that month`, gbp(Math.abs(inCat))]] },
    work: [['Category', 'fixed rules on the description', cat], ['Total for this description', `sum of ${same.length} row${same.length === 1 ? '' : 's'}`, gbp(Math.abs(total))]] };
}
function demoAnswer(q, r) {
  if (/declin|fail|why/.test(q)) return { src: 'Payments', topic: r.kind === 'request' ? 'About this request' : 'Why no money moved', ev: 'interp',
    text: r.kind === 'request' ? `This request for ${gbpP(r.pence)} is a record and a message you can share. Nobody has paid it, and in this prototype it can’t be paid: there is no payment provider.` : `Nothing was declined: this ${r.kind === 'add' ? 'top-up' : 'payment'} of ${gbpP(r.pence)} was recorded as a demo. Resolute isn’t connected to a payment provider, so no money can move. With a licensed partner, a real payment would show pending, completed or failed, and a decline would come with the provider’s reason.`,
    actions: [{ label: 'Open Payments', go: '#payments' }] };
  return null;
}

/** Context for the current screen, used by the Ask field at the top. */
export function screenContext() {
  const r = document.body.dataset.route || 'home';
  const C = {
    home: { label: 'Home', icon: 'home', prompts: ['Where did my money go?', 'How much is left over each month?', 'What are my regular payments?'] },
    insights: { label: 'Insights', icon: 'pie', prompts: ['Where did my money go?', 'What do my debts cost me?', 'What do my goals need?'] },
    cashflow: { label: 'Insights', icon: 'pie', prompts: ['Where did my money go?', 'What do my debts cost me?', 'What do my goals need?'] },
    payments: { label: 'Payments', icon: 'swap', prompts: ['Why didn’t money move?', 'How would sending money from Nepal work?', 'What are my regular payments?'] },
    rewards: { label: 'Rewards', icon: 'star', prompts: ['How do I earn ResPoints?', 'What can points buy?', 'How does the Passport work?'] },
    cards: { label: 'Cards', icon: 'card', prompts: ['What is a virtual card?', 'How do I unlock a card design?', 'Is this a real card?'] },
    invest: { label: 'Invest', icon: 'markets', prompts: ['How is the FTSE 100 today?', 'How is Gold today?', 'What moved today and why?'] },
    passport: { label: 'Passport', icon: 'globe', prompts: ['Which stamps am I close to?', 'What privileges do I have?', 'Who can see my Passport?'] },
  };
  return C[r] || { label: 'Resolute AI', icon: 'chats', prompts: ['Where did my money go?', 'How is the FTSE 100 today?', 'What do my goals need?'] };
}

// Fixed answers for the app's own features (Rewards, Cards, demo payments)
const FAQ = [
  [/earn (res)?points|how .*points/, { topic: 'Earning ResPoints', text: 'You earn ResPoints for everyday actions: completing your profile, setting savings goals, loading a statement and, later, card spending and learning modules. Points are never given for trading or for how often you trade.', actions: [{ label: 'Open Rewards', go: '#rewards' }] }],
  [/points buy|spend points/, { topic: 'What points buy', text: 'Points unlock Design cards such as Mandala and Barkha. Passport cards are earned where you live and use your card, and Signature cards with loyalty milestones: neither can be bought with points. Partner offers are samples for now.', actions: [{ label: 'Open Cards', go: '#cards' }] }],
  [/passport|stamp/, { topic: 'Resolute Passport', text: 'Your Passport records the places you live in and use your card in. Living somewhere, or using your card there on 3 separate days, earns that place’s card and its local privileges, which stay yours whichever design you use. It is private by default, and any stamp can be hidden or removed.', actions: [{ label: 'Open Passport', go: '#passport' }] }],
  [/cash value/, { topic: 'Cash value', text: 'No. ResPoints in this prototype are demo points with no cash value, and they can’t be exchanged for money.' }],
  [/virtual card|real card|card design|unlock .*design/, { topic: 'Virtual cards', text: 'A virtual card would live in the app for online payments. Here the cards are designs only: the details on the back are placeholders (•••• 0000), not a real card. Passport cards are earned by living somewhere or using the card there on separate days; Design cards unlock with ResPoints; Signature cards come with loyalty milestones.', actions: [{ label: 'Open Cards', go: '#cards' }] }],
  [/didn.t money move|no money|money move/, { topic: 'Why no money moved', text: 'Payments in Resolute are a demo. No bank or payment provider is connected, so every top-up, payment and request is recorded in this browser only. A licensed partner would move real money.', actions: [{ label: 'Open Payments', go: '#payments' }] }],
  [/nepal/, { topic: 'Sending from Nepal', text: 'Money from Nepal to the UK needs a licensed bank or remitter in Nepal and a UK partner. The Pay from Nepal planner works out the rupees, fees, limits and paperwork for a payment today.', actions: [{ label: 'Open the planner', go: '#insights-nepal' }] }],
];

/** Figures in the answer text checked against its card and working. */
function check(a) {
  const nums = (s) => (String(s || '').match(/£[\d,]+(?:\.\d+)?|\d+(?:\.\d+)?%/g) || []);
  const figures = nums(a.text); if (!figures.length) return null;
  const src = new Set([...nums(JSON.stringify(a.card || '')), ...nums(JSON.stringify(a.work || ''))]);
  return { figures: figures.length, matched: figures.filter((f) => src.has(f)).length };
}
const checkLine = (k) => (k ? `<p class="as-chk ${k.matched === k.figures ? 'ok' : 'warn'}">${icon(k.matched === k.figures ? 'check' : 'alert', 's')}${k.matched} of ${k.figures} figure${k.figures === 1 ? '' : 's'} match the working</p>` : '<p class="as-chk none">No figures in this answer</p>');

/**
 * Open the Ask sheet.
 * ctx: { label, icon, prompts, txn?, demo? }  q: a question to ask at once  brief: an answer to show first
 */
export function openAsk({ ctx = screenContext(), q = '', brief = null, transition = false } = {}) {
  const log = brief ? [{ a: brief, done: true }] : [];
  let body, timer = 0;

  const msgHTML = (m, i) => m.me ? `<div class="as-me">${esc(m.text)}</div>`
    : `<div class="as-ai" ${i === 0 && brief ? 'data-brief-target' : ''}><div class="as-ans"><div class="qa-ah"><b>${esc(m.a.topic || 'Answer')}</b>${m.a.src ? `<span class="qa-src">${esc(m.a.src)}</span>` : ''}</div>
        <p class="as-txt" data-i="${i}">${m.done ? esc(m.a.text) : ''}</p>
        <div class="as-more" ${m.done ? '' : 'hidden'}>${card(m.a.card)}${acts(m.a.actions, i)}${work(m.a.work)}${checkLine(check(m.a))}</div></div></div>`;
  const html = () => `<div class="as">
      <header class="as-h">${avatarHTML('resolute', { size: 34 })}<div><b>Ask Resolute</b><small><span class="tag sim">${esc(ENGINE.label)}</span> Your own figures, worked out here</small></div></header>
      ${ctx ? `<p class="as-ctx">${icon(ctx.icon || 'info', 's')}<span>About: <b>${esc(ctx.label)}</b></span></p>` : ''}
      <div class="as-log" aria-live="polite">${log.length ? log.map(msgHTML).join('') : `<div class="as-empty"><p>Ask about ${esc(ctx?.label?.toLowerCase() || 'your money')}, or pick a question.</p></div>`}</div>
      <div class="as-sug" role="group" aria-label="Suggested questions">${(ctx?.prompts || []).map((p) => `<button class="chip" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <div class="as-find" hidden></div>
      <form class="as-in" data-form><input class="input" name="q" autocomplete="off" placeholder="Ask, or search transactions and pages" aria-label="Ask or search" aria-controls="asFind"><button class="btn gilt" aria-label="Ask">${icon('up')}</button></form>
    </div>`;

  const stream = (i) => {
    const m = log[i], el = body.querySelector(`.as-txt[data-i="${i}"]`), more = el?.parentElement.querySelector('.as-more');
    const av = body.querySelector('.as-h .rqa');
    if (!el) return;
    if (reduce()) { el.textContent = m.a.text; more.hidden = false; m.done = true; setAvatarState(av, 'done'); return; }
    const words = m.a.text.split(/(\s+)/); let n = 0;
    setAvatarState(av, 'writing');
    const tick = () => {
      n = Math.min(words.length, n + 3); el.textContent = words.slice(0, n).join('');
      if (n < words.length) timer = setTimeout(tick, 28);
      else { more.hidden = false; more.classList.add('as-in-anim'); m.done = true; setAvatarState(av, 'done'); setTimeout(() => setAvatarState(av, 'idle'), 1800); scroll(); }
      scroll();
    };
    tick();
  };
  const scroll = () => { const l = body.querySelector('.as-log'); if (l) l.scrollTop = l.scrollHeight; };

  // Search as you type: transactions from your statement and the app's own pages.
  let found = [];
  const PAGES = [['Insights', '#insights', 'pie'], ['Payments', '#payments', 'swap'], ['Transaction history', '#payments-history', 'library'], ['Cards', '#cards', 'card'], ['Rewards', '#rewards', 'star'], ['Invest', '#invest', 'markets'], ['Savings goals', '#insights-goals', 'target'], ['Pay from Nepal', '#insights-nepal', 'globe'], ['Calculators', '#money', 'calc'], ['Alerts', '#alerts', 'bell'], ['Forecasts', '#forecasts', 'target'], ['Profile', '#profile', 'user'], ['Settings', '#settings', 'sliders'], ['Trust centre', '#trust', 'shield']];
  const find = (v) => {
    const box = body.querySelector('.as-find'), t = v.trim().toLowerCase();
    if (t.length < 2) { box.hidden = true; box.innerHTML = ''; return; }
    const f = getFlow();
    found = f ? f.rows.filter((r) => r.desc.toLowerCase().includes(t) || catName(r.cat).toLowerCase().includes(t)).sort((a, b) => b.date - a.date).slice(0, 4) : [];
    const pages = PAGES.filter(([l]) => l.toLowerCase().includes(t)).slice(0, 3);
    if (!found.length && !pages.length) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `${found.map((r, i) => `<button class="as-fr" data-fx="${i}">${icon('library', 's')}<span>${esc(r.desc)}</span><b class="num">${gbp(r.amt)}</b></button>`).join('')}${pages.map(([l, h, ic]) => `<a class="as-fr" href="${h}" data-sh-close>${icon(ic, 's')}<span>${esc(l)}</span>${icon('chevr', 's')}</a>`).join('')}<small>Press Enter to ask Resolute instead</small>`;
  };
  const ask = (text) => {
    text = text.trim(); if (!text) return;
    body.querySelector('.as-find').hidden = true;
    clearTimeout(timer); log.forEach((m) => { m.done = true; });
    const t = text.toLowerCase();
    let a = null;
    if (ctx?.txn) a = /this|regular|payment|what is/.test(t) ? txnAnswer(t, ctx.txn) : null;
    if (!a && ctx?.demo) a = demoAnswer(t, ctx.demo);
    if (!a && /what moved|moved today/.test(t)) { const ms = moves(3); a = { src: 'Sample market data', topic: 'What moved today', ev: 'computed', text: ms.map((m) => m.text.split(': ')[0] + '.').join(' ') + ' Ranked by how unusual each move was for that instrument.', card: { type: 'list', rows: ms.map((m) => [m.i.name, `${m.q.pct >= 0 ? '+' : '−'}${Math.abs(m.q.pct).toFixed(2)}%`]) }, actions: [{ label: 'Open Invest', go: '#invest' }] }; }
    if (!a) a = passportAnswer(t);
    if (!a) for (const [re, x] of FAQ) if (re.test(t)) { a = { src: 'Resolute', ev: 'interp', ...x }; break; }
    a ||= answer(text);
    log.push({ me: true, text }, { a, done: false });
    body.querySelector('.as-log').innerHTML = log.map(msgHTML).join('');
    stream(log.length - 1);
  };

  openSheet({
    label: 'Ask Resolute', cls: 'shs-ask' + (brief ? ' shs-full' : '') + (transition ? ' shs-vt' : ''), html: '<div data-ask-root></div>',
    onMount(b) {
      body = b.querySelector('[data-ask-root]');
      body.innerHTML = html();
      body.addEventListener('submit', (e) => { e.preventDefault(); const i = body.querySelector('[name=q]'); ask(i.value); i.value = ''; });
      body.addEventListener('input', (e) => { if (e.target.name === 'q') find(e.target.value); });
      body.addEventListener('click', (e) => {
        const fx = e.target.closest('[data-fx]'); if (fx) { const r = found[+fx.dataset.fx]; closeSheet(true); openTxn(r); return; }
        const p = e.target.closest('[data-p]'); if (p) { ask(p.dataset.p); return; }
        const x = e.target.closest('[data-qa-act]');
        if (x) {
          const [i, k] = x.dataset.qaAct.split(':').map(Number), act = log[i].a.actions[k];
          if (act.do === 'sample') { loadSample(); toast('Invented statement loaded for this tab'); const last = [...log].reverse().find((m) => m.me); if (last) ask(last.text); return; }
          if (act.go) { closeSheet(true); location.hash = act.go.slice(1); return; }
          if (act.research) { closeSheet(true); startResearch(act.research); }
        }
      });
      if (q) ask(q);
      else setTimeout(() => body.querySelector('[name=q]')?.focus({ preventScroll: true }), 80);
    },
    onClose() { clearTimeout(timer); },
  });
}

// Questions about the person's own Passport, answered from what this browser holds: stamps, days and
// privileges. It works on every AI plan, because a plan never decides privileges or what you can see
// of your own record. Nothing here suggests spending: progress is counted in days, never amounts.
function passportAnswer(t) {
  if (!/passport|stamp|privilege|perk|what do i get|close to|nearly earn|who can see|hidden/.test(t)) return null;
  if (!/\b(my|i|am i|do i|me)\b|close|who can see|hidden/.test(t)) return null; // general "how does it work" stays with the FAQ
  const st = stamps(), act = [{ label: 'Open Passport', go: '#passport' }];
  const base = { src: 'Your Passport', ev: 'computed', actions: act };
  if (/close|nearly|next|almost|progress/.test(t)) {
    const open = st.filter((s) => !s.earned && !s.resident && s.days > 0).sort((a, b) => b.days - a.days);
    if (!open.length) return { ...base, topic: 'Stamps in progress', text: `No stamps are part-way. A place joins your Passport the first day you use your card there, and its card is yours after ${DAYS} separate days. Any amount counts, even one coffee.` };
    const top = open[0];
    return { ...base, topic: 'Stamps in progress', text: `${top.name} is closest: ${top.days} of ${DAYS} days.${open.length > 1 ? ` ${open.length - 1} other place${open.length > 2 ? 's are' : ' is'} part-way too.` : ''} Days are counted, never amounts, so there is nothing to spend towards.`,
      card: { type: 'list', rows: open.map((s) => [s.name, `${s.days} of ${DAYS} days`]) } };
  }
  if (/who can see|private|public|hidden|share/.test(t)) {
    const hid = st.filter((s) => s.hidden).length;
    return { ...base, topic: 'Who can see your Passport', text: `${passportPublic() ? 'Sharing is allowed, but sharing itself is not built yet, so nobody else can see it today.' : 'Only you: your Passport is private.'} ${hid ? `${hid} stamp${hid === 1 ? ' is' : 's are'} hidden and would never be shared.` : 'No stamps are hidden.'} In this prototype everything stays in this browser.` };
  }
  if (/privilege|perk|what do i get|benefit/.test(t)) {
    const pv = privileges(), q = pv.filter((p) => t.includes(p.name.toLowerCase()));
    const list = q.length ? q : pv;
    if (!list.length) return { ...base, topic: 'Your privileges', text: `None yet. Privileges come with an earned place: where you live, or somewhere you have used your card on ${DAYS} separate days. They are proposed benefits, not yet confirmed with partners.` };
    return { ...base, topic: 'Your privileges', text: `From ${list.map((p) => p.name).join(' and ')}. These are illustrative: proposed with partners, not confirmed. They stay yours whichever card design you use, and no AI plan changes them.`,
      card: { type: 'list', rows: list.flatMap((p) => p.perks.map((k) => [k, p.name])) } };
  }
  const earned = st.filter((s) => s.earned || s.resident).length;
  if (!st.length) return { ...base, topic: 'Your Passport', text: 'It is empty for now. Your home appears once it is in your profile, and places you use your card in join it.' };
  return { ...base, topic: 'Your Passport', text: `${st.length} stamp${st.length === 1 ? '' : 's'}, ${earned} earned. It is ${passportPublic() ? 'set to allow sharing (not built yet)' : 'private'}.`,
    card: { type: 'list', rows: st.map((s) => [s.name, s.resident ? 'Home' : s.earned ? 'Earned' : `${s.days} of ${DAYS} days`]) } };
}
