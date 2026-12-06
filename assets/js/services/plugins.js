// Plugins: optional packs a person switches on. Each declares what it reads, whether it uses the
// network, and what it adds to the app. The policy gate (v2 report) enforces the same declarations
// once the harness serves them; here they decide what the app shows.
import { store } from '../lib/dom.js';

export const PLUGINS = [
  { id: 'brief', name: 'Morning brief', by: 'Resolute Quant', version: '1.0', icon: 'today', status: 'ready', def: true,
    what: 'A short summary at the top of Home: your watchlist’s biggest moves, alerts close to firing and forecasts due.', reads: ['Watchlist', 'Alerts', 'Forecasts'], network: 'None', adds: 'A card on Home' },
  { id: 'money', name: 'UK money tools', by: 'Resolute Quant', version: '1.0', icon: 'coin', status: 'ready', def: true,
    what: 'Cash flow from a bank statement (income, essentials, debts, regular payments), savings goals, a Nepal tuition and medical payment planner, plus ISA, emergency fund, overpay-or-save and pension tools. Every result shows its working.', reads: ['Your inputs', 'A statement you choose, in this tab only'], network: 'None', adds: 'Cash flow and Money tools in the menu' },
  { id: 'glossary', name: 'Plain English', by: 'Resolute Quant', version: '1.0', icon: 'library', status: 'ready', def: true,
    what: 'Underlines finance words in answers (gilt, duration, drawdown, ISA and more). Tap one for a one-line meaning.', reads: ['Answer text, in this browser'], network: 'None', adds: 'Definitions in answers' },
  { id: 'live', name: 'Live quotes', by: 'Resolute Quant', version: '0.9', icon: 'pulse', status: 'ready', def: false, needs: 'Alpha Vantage connector',
    what: 'Adds a live quote from your own Alpha Vantage account to instrument pages, next to the simulated price.', reads: ['Alpha Vantage, through your connector'], network: 'Alpha Vantage only', adds: 'A live card on instrument pages' },
  { id: 'nepali', name: 'नेपाली language pack', by: 'Resolute Quant', version: '0.3 preview', icon: 'globe', status: 'ready', def: false,
    what: 'Shows the menu, Home and the message box in Nepali. Answers stay in English in this preview.', reads: ['Nothing'], network: 'None', adds: 'Nepali labels' },
  { id: 'edgar', name: 'Filings reader', by: 'Resolute Quant', version: '—', icon: 'file', status: 'planned', gate: 'Gate B',
    what: 'Searches 10-K and 10-Q filings from SEC EDGAR and cites the page each figure came from.', reads: ['SEC EDGAR (public)'], network: 'Harness only', adds: 'A filings tool for every desk' },
  { id: 'kronos', name: 'Kronos forecasts', by: 'Resolute Quant', version: '—', icon: 'target', status: 'planned', gate: 'after Gate C',
    what: 'Runs the open Kronos candlestick model as a tool and scores it like HAR. Forecasts hidden if it fails its marks.', reads: ['Price history'], network: 'None, runs locally', adds: 'A forecast tool' },
];

const saved = Array.isArray(store.get('plugins', null)) ? store.get('plugins') : null;
const on = new Set(saved || PLUGINS.filter((p) => p.def).map((p) => p.id));
export const enabled = (id) => on.has(id);
export function setPlugin(id, v) { if (v) on.add(id); else on.delete(id); store.set('plugins', [...on]); }

// ---------- Nepali pack: labels only ----------
const NE = {
  'New research': 'नयाँ अनुसन्धान', 'New chat': 'नयाँ कुराकानी', Chats: 'कुराकानीहरू', Search: 'खोज', Markets: 'बजार', Forecasts: 'पूर्वानुमान', Library: 'पुस्तकालय', Agents: 'एजेन्टहरू',
  Alerts: 'सूचनाहरू', 'Money tools': 'पैसा उपकरण', 'Cash flow': 'नगद प्रवाह', Watchlist: 'निगरानी सूची', Portfolios: 'पोर्टफोलियो', System: 'प्रणाली', Models: 'मोडेलहरू',
  Diagnostics: 'निदान', Risk: 'जोखिम', Settings: 'सेटिङ', 'Trust centre': 'विश्वास केन्द्र', Connectors: 'कनेक्टरहरू', Plugins: 'प्लगइनहरू',
  'My portfolio': 'मेरो पोर्टफोलियो', 'Sample portfolio': 'नमुना पोर्टफोलियो', Today: 'आज', Research: 'अनुसन्धान', Portfolio: 'पोर्टफोलियो', Macro: 'म्याक्रो', Automate: 'स्वचालन',
  'Ask about markets, a ticker, macro or your portfolio…': 'बजार, टिकर, म्याक्रो वा आफ्नो पोर्टफोलियोबारे सोध्नुहोस्…',
  'Good morning': 'शुभ प्रभात', 'Good afternoon': 'शुभ दिउँसो', 'Good evening': 'शुभ साँझ', 'Late session': 'शुभ रात्रि', 'Plans': 'योजनाहरू',
};
export const t = (s) => (on.has('nepali') && NE[s]) || s;
