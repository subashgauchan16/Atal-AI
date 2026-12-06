// Plain English plugin: underline finance words in answers; tap one for a one-line meaning.
// Works on text already in the page; nothing is sent anywhere.
import { enabled } from '../services/plugins.js';

export const GLOSSARY = {
  gilt: 'A UK government bond. You lend to the government and receive interest.',
  gilts: 'UK government bonds. You lend to the government and receive interest.',
  duration: 'How sensitive a bond’s price is to interest rates: a duration of 7 means about a 7% fall for a 1-point rise in rates.',
  yield: 'The return you get from an investment each year, as a percentage of its price.',
  volatility: 'How much a price swings up and down. Higher volatility means bigger, less predictable moves.',
  drawdown: 'The fall from a previous high to a later low, as a percentage.',
  'bank rate': 'The Bank of England’s main interest rate, which shapes savings and mortgage rates.',
  isa: 'Individual Savings Account: interest, dividends and gains inside it are tax-free in the UK.',
  'basis points': 'Hundredths of a percentage point: 50 basis points is 0.5%.',
  bp: 'Basis points: hundredths of a percentage point.',
  'moving average': 'The average price over a set number of days, used to show the trend.',
  'ftse 100': 'An index of the 100 largest companies listed in London.',
  dividend: 'Cash a company pays to its shareholders out of its profits.',
  'p/e': 'Price to earnings: the share price divided by profit per share. Higher means more expected growth, or more expensive.',
  diversification: 'Spreading money across different investments so one bad result does less damage.',
  convexity: 'How a bond’s duration itself changes as rates move; it makes large moves less painful than duration alone suggests.',
};
const TERMS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
const RE = new RegExp(`\\b(${TERMS.map((t) => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|')})\\b`, 'i');

/** Wrap the first occurrence of each term in the answer's prose. */
export function applyGlossary(root) {
  if (!enabled('glossary') || !root) return;
  const seen = new Set();
  root.querySelectorAll('.prose p, .verdict .vt, .blk-b li span, .opt p').forEach((el) => {
    if (el.dataset.gl) return; el.dataset.gl = '1';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const m = n.nodeValue.match(RE); if (!m) continue;
      const key = m[1].toLowerCase(); if (seen.has(key)) continue; seen.add(key);
      const after = n.splitText(m.index); after.nodeValue = after.nodeValue.slice(m[1].length);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'gl'; b.textContent = m[1]; b.dataset.term = key;
      b.setAttribute('aria-label', `${m[1]}: ${GLOSSARY[key]}`);
      n.parentNode.insertBefore(b, after);
    }
  });
}

let pop = null;
document.addEventListener('click', (e) => {
  const b = e.target.closest('.gl');
  pop?.remove(); pop = null;
  if (!b) return;
  pop = document.createElement('div'); pop.className = 'gl-pop'; pop.setAttribute('role', 'tooltip');
  const t = document.createElement('b'); t.textContent = b.textContent; const d = document.createElement('span'); d.textContent = GLOSSARY[b.dataset.term];
  pop.append(t, d); document.body.appendChild(pop);
  const r = b.getBoundingClientRect(), w = Math.min(300, innerWidth - 20);
  Object.assign(pop.style, { width: w + 'px', left: Math.max(10, Math.min(r.left, innerWidth - w - 10)) + 'px', top: (r.bottom + 6) + 'px' });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { pop?.remove(); pop = null; } });
