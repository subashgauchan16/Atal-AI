// AI plans: Free and Plus. They decide only which RQ model you can use and how many credits you get
// each month. They never decide money features, card designs, Passport cards or privileges.
// "Subscription unlocks intelligence." No checkout exists in the prototype: choosing Plus here is a
// labelled demo, and nothing is charged.
import { settings, setSetting } from './account.js';

export const AI_PLANS = [
  { id: 'free', name: 'AI Free', price: 'Free', credits: 500, models: ['gyan'], line: 'Everyday questions with RQ-Gyan',
    items: ['RQ-Gyan, the standard model', 'Questions about your money and markets', 'Every figure shows its working'] },
  { id: 'plus', name: 'AI Plus', price: 'Price to be set', credits: 3000, models: ['gyan', 'tarka'], line: 'Advanced reasoning with RQ-Tarka',
    items: ['Everything in AI Free', 'RQ-Tarka, the advanced reasoning model', 'Six times the monthly credits', 'Longer answers and what-if scenarios'] },
];
export const aiPlan = () => AI_PLANS.find((p) => p.id === settings.aiPlan) || AI_PLANS[0];
export const setAiPlan = (id) => setSetting('aiPlan', id);
/** Can the current plan use this RQ model? */
export const canUse = (modelId) => aiPlan().models.includes(modelId);
export const planFor = (modelId) => AI_PLANS.find((p) => p.models.includes(modelId)) || AI_PLANS[0];
export const AI_NOTE = 'Your AI plan never changes your account, cards, Passport or privileges. Those are the same for everyone.';
