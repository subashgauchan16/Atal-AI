# Atal AI

**Resolute AI for everyday money: part of the [Resolute Quant](https://subashgauchan16.github.io/Resolute-Quant/) project.**

*Atal* (अटल) is Nepali for *steadfast* or *resolute*. Atal AI is the repository for **Resolute AI**, the consumer app of Resolute Quant. It's a personal-finance app first, with an AI assistant built in.

> Prototype. Figures come from a bank statement you load or from labelled sample data. Payments are demos and no money moves. Nothing here is financial advice.

## Where it fits in Resolute Quant

Resolute Quant is a market research terminal built in the open, with stage gates deciding progress. It places no real orders and claims no profitability. Atal AI is the everyday-consumer side of the same project:

| | Resolute Quant terminal | Atal AI (Resolute AI) |
|---|---|---|
| For | Researchers, analysts and quants | Everyday people managing their own money |
| Shape | Research terminal, runs locally | Phone-first app with a banking app's feel |
| AI | Research workspace and paper-trading desks | An assistant that explains your own figures and shows the working |
| Models | Research models tested against gates | RQ models (Gyan, Jyoti, Tarka, Pragya, Bodhi), planned. Training has not started, so answers today come from a scripted preview |

Both follow the same rules:
- Show the working behind every figure.
- Keep your data to yourself.
- Never claim what isn't tested.

As an example of the last rule, the app forecasts only how much a price may move, never which way. That matches the project's research so far: direction models failed, and one volatility method passed its development tests.

## Try it on an iPhone

1. Open the GitHub Pages link for this repository in Safari.
2. Tap Share, then **Add to Home Screen**. Leave **Open as Web App** on.
3. Open **Resolute AI** from your Home Screen. It runs full-screen, like an installed app.

## What's real and what's a demo

| Area | Status |
|---|---|
| Balance, spending, transactions, insights, goals | Real calculations over a statement you load (CSV). The statement stays in your browser tab and is never uploaded. An invented statement is available and labelled wherever it shows. |
| Add money, Send, Request | Demo. No payment provider is connected. A licensed partner would hold money and collect card or bank details in its own screens. |
| Cards | Original designs only. The back shows placeholders (•••• 0000), never a real card number. |
| ResPoints | Demo points with no cash value. They're earned for everyday actions in the app and never for trading. |
| Invest | Sample prices. "What moved and why" ranks moves by how unusual they were, not by gain. There's no buying or selling. |
| Forecasts | The real record is empty. Sample history appears only behind a toggle marked as invented. |
| Resolute AI | Scripted preview: fixed rules over your own figures. No language model is connected. |

## Run it locally

Plain HTML, CSS and JavaScript modules, with no build step:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Licence

**Proprietary. All rights reserved.** This code is publicly viewable for demonstration only. No licence is granted: nothing here may be copied, reused, modified, hosted or distributed without written permission. See [LICENSE](LICENSE).

---

Built by Subash Gauchan · Resolute AI, powered by Resolute Quant.
