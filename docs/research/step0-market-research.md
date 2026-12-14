# Step 0: market research

Date: 2026-12-14. Scope: public pages and public reviews only. No accounts were created and nothing behind a login was read.

**Method and limits.** This session's network could not open competitor websites directly, so the findings come
from web-search results that quote those pages (official pages, app stores, Trustpilot, Capterra/G2, help forums,
news). Review sites are self-selected samples. Treat the complaint patterns as qualitative signals, not
measurements. I found very few Spanish-language reviews; that gap is itself a finding, and Phase 1 interviews should fill it.

## Summary

1. **Nobody owns university-level, interactive dynamical systems.** The options are free academic applets (PPLANE web versions, the UBC phase plotter, the Innsbruck applet), many years old, plus do-it-yourself graphs in Desmos or GeoGebra. None is polished, mobile-friendly, bilingual or connected to explanations and quizzes.
2. **Spanish at university level is thin.** Khan Academy calls its Spanish site a work in progress whose translations lag English. Brilliant shows no evidence of Spanish course content. PhET is strong in Spanish but aimed at introductory levels.
3. **Billing trust is a differentiator.** Brilliant's most repeated complaints are annual auto-renewals after trials, missed reminders, hard-to-find cancellation and refused refunds. Clear renewal reminders and one-click cancellation cost little and answer the market's top complaint.
4. **Lightweight beats heavy.** Labster's complaints center on bugs, freezing, slow loading and devices heating up. A Canvas 2D app with small bundles runs well on the mid-range phones common in Latin America.
5. **Free incumbents set expectations.** PhET, GeoGebra and Desmos are free, so the paid tier must sell what only a server can give (saving, sharing, history, advanced modes), as your brief already says.

## Competitors

| Product | Price (public) | What users praise | Repeated complaints | Gap for us |
|---|---|---|---|---|
| **Brilliant** | Third-party figures: about $25–28/month or about $130–150/year (US). Group plan: 3 seats $33.99/month + $10.10 per extra seat (Brilliant's page). Colombian App Store in-app prices: COP 49,900, 52,900 and 324,900 (periods not shown). | Intuitive, puzzle-like, gamified streaks, a tutor that guides rather than giving answers, responsive support | Unexpected annual renewal after trial; reminder emails missed; refunds refused; cancel option hard to find; some find lessons too easy; one reviewer notes a shift away from advanced science/physics toward math, data and CS. Trustpilot about 4/5 from about 3K reviews. | Depth (university), Spanish, honest billing, real simulations rather than puzzles |
| **PhET** (CU Boulder) | Free. Its first premium product, PhET Studio, is sold through "PhET Premium for Classroom Use" licenses (Impact Report 2025). | Free, research-based, widely translated (Spanish was its second most-used language in a 2018 CU report) | Funding is mostly grants and donations, and a secondary source reports an NSF grant termination. Some legacy Java sims still run through CheerpJ while HTML5 conversion continues. Research notes that college-level evidence is sparse. | University topics, dynamical systems, integrated explanations and quizzes |
| **GeoGebra** | Free for non-commercial use | Powerful, free; an app-store reviewer praised it as ad-free | Interface changes (menus replaced by touch-style UI), forced login, crashes, CAS features removed in a past update, learning curve. Owner Byju's (since Dec 2021, about $100M) has been in insolvency proceedings since 2024. | Guided experiences instead of a blank canvas; owner instability is a risk teachers may notice |
| **Desmos** | Free (Desmos Studio, a public benefit corporation); the classroom product became Amplify Classroom in June 2025 | Easy graphing, used by 75M+ people a year | Some features complex; no direct limits (Wikipedia). For ODEs: slope fields exist as community graphs; no built-in phase-plane or stability analysis (my assessment). | Dynamics and physics simulations are do-it-yourself in Desmos |
| **Khan Academy** | Free; Khanmigo AI tutor $4/month or $44/year, US only | Free, complete school curriculum | Spanish translations lag English; learners asked for practice in multivariable calculus and differential equations (Khan later announced multivariable practice) | University-level interactive practice in Spanish |
| **Labster** (paid) | Institutional, from $5,000/year; per-enrollment models | Makes hard-to-run experiments accessible | Bugs and freezing, slow loading, devices heating up; Trustpilot 2.3/5 (few reviews) | Lightweight, reliable, individual purchase |
| **Pivot Interactives** (paid) | $10 per seat per semester (US pricing on its site) | Real-video physics labs | Teacher-purchased; not self-serve for students | Self-serve for students |
| **Wolfram\|Alpha Pro** (paid) | $9.99/month, or $5/month billed $60/year; student plans exist | (Not researched; included as a price anchor for what students pay for math help) | — | Shows students already pay about $5–10/month for math tools |

## What this means for positioning

- **Lead with the dynamical-systems lab.** It's the clearest uncontested space, and it suits your background.
- **Be university-grade in both languages from day one**, with decimal commas where they belong and Spanish written by a native speaker, not machine-translated.
- **Make correctness visible.** A "How we tested this" box on each simulation turns your physics background into a trust signal no competitor advertises.
- **Make billing kind:** a reminder email before every renewal, one-click cancellation, and a stated refund policy.
- **Stay light:** Canvas 2D, no multi-megabyte charting libraries, fast on mid-range phones.

## Payment options for a solo founder in Colombia (decision P-2, Phase 3)

| Option | Fees (public figures; verify) | Handles global VAT/sales tax | Fit for a Colombian solo founder | Notes |
|---|---|---|---|---|
| **Paddle** (merchant of record) | 5% + $0.50 per transaction; separate terms under $10; up to 1.5% FX margin on some payouts | Yes | Paddle lists Colombia/COP among its supported countries. Confirm seller onboarding and payout method for an individual in Colombia during sign-up. | Mature; subscription lifecycle and dunning built in |
| **Polar** (merchant of record) | about 4% + $0.40 (third-party figure) | Yes | Colombia is on Polar's payout-country list (via Stripe Connect Express) | Newer, developer-focused |
| **Lemon Squeezy** (merchant of record) | about 5% + $0.50 (third-party) | Yes | Bank payouts in 79 countries plus PayPal | Owned by Stripe since 2024. Stripe now promotes its own Managed Payments; LS's long-term future is unclear (closure claims are unverified). |
| **Stripe via a US LLC** (optionally Stripe Managed Payments as merchant of record) | Stripe fees, plus Managed Payments fee if used (not researched) | Only with Managed Payments | Requires a US company: Stripe Atlas $500, then $100/year agent and Delaware LLC tax (sources say $300–400/year), plus US filings (e.g. Form 5472) and an accountant | Most flexible, but the most paperwork |
| **Wompi** (Bancolombia) | 2.65% + COP 700 + taxes per approved online card payment (Bancolombia page) | No; COP only, you handle Colombian tax | Yes, local (RUT, bank account) | Local methods (PSE, Nequi). Recurring billing is not clearly documented, so we would build card-token charging. |
| **Mercado Pago Colombia** | about 2.99% + COP 800 + IVA (third-party, unverified) | No | Yes, local | Has an official subscriptions product with automatic retries |

My recommendation: **a merchant of record (Paddle, or Polar) as the main provider**, because it collects and files
VAT and sales tax for every country, which is the paperwork that would otherwise eat a solo founder's weekends.
Add **Wompi later** only if Latin American demand for monthly, local-method payments shows up in the data. Talk to
a Colombian contador before Phase 3 about RUT, the export-of-services IVA treatment and income tax.

## Sources

Brilliant
- https://brilliant.org/help/pricing-and-plans/how-much-does-brilliant-premium-cost/
- https://brilliant.org/premium/group-plans/
- https://coddy.tech/vs/brilliant-pricing · https://subger.com/en/service/brilliant
- https://www.trustpilot.com/review/brilliant.org?page=7 · https://uk.trustpilot.com/review/brilliant.org?page=4
- https://apps.apple.com/co/app/id913335252 · https://brighterly.com/blog/is-brilliant-org-worth-it

Khan Academy
- https://www.khanmigo.ai/parents · https://support.khanacademy.org/hc/tr/articles/25921448458893
- https://blog.khanacademy.org/khan-academy-en-espanol/
- https://support.khanacademy.org/hc/fr/community/posts/360002202592/comments/360000595651

PhET
- https://phet.colorado.edu/publications/PhET_Impact_Report_2025.pdf
- https://phet.colorado.edu/assets/legal/phet-premium-for-classroom-use-license-purchase-agreement.pdf
- https://phet.colorado.edu/el/troubleshooting
- https://www.colorado.edu/asmagazine/2018/02/27/grad-student-helps-science-sims-break-language-barriers
- https://link.springer.com/article/10.1186/s40594-024-00490-7

GeoGebra
- https://en.wikipedia.org/wiki/GeoGebra · https://techcrunch.com/2021/12/08/byjus-geogebra-austria/amp
- https://apps.apple.com/us/app/id687678494 · https://justuseapp.com/en/app/1146717204/geogebra-graphing-calculator/reviews

Desmos
- https://desmos.com/about · https://amplify.com/news/amplify-acquires-desmos-curriculum-to-build-the-future-of-math-instruction-desmos-calculators-to-remain-independent-and-free-to-all/

Smaller paid tools
- https://www.labster.com/pricing · https://ca.trustpilot.com/review/labster.com · https://www.g2.com/products/labster/reviews
- https://pivotinteractives.com/pricing · https://wolframalpha.com/pricing

Phase-plane tools
- https://aeb019.hosted.uark.edu/pplane.html · https://personal.math.ubc.ca/~israel/applet/pplane/PhasePlane.html
- https://www.uibk.ac.at/en/engineering-mathematics/software/afcs/dynamical-systems/

Payments, hosting, legal, price anchors
- https://www.paddle.com/pricing · https://developer.paddle.com/concepts/sell/supported-countries-locales
- https://polar.sh/docs/merchant-of-record/supported-countries · https://lemonsqueezy.com/blog/new-bank-payouts
- https://stripe.com/managed-payments · https://docs.stripe.com/changelog/dahlia/2026-04-22/managed-payments
- https://stripe.com/resources/more/how-much-does-it-cost-to-form-an-llc-in-delaware-fees-and-other-costs
- https://www.bancolombia.com/negocios/productos/recaudos/datafono · https://wompi.co/assets/downloadble/reglamento-Comercios-Colombia.pdf
- https://www.mercadopago.com.co/herramientas-para-vender/suscripciones
- https://vercel.com/docs/plans/hobby · https://vercel.com/docs/limits/fair-use-guidelines · https://supabase.com/pricing
- https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981 (Ley 1581 de 2012)
- https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646 (Decreto 1377 de 2013)
- https://www.spotify.com/co-es/premium/
- https://normograma.mintic.gov.co/mintic/compilacion/docs/decreto_0159_2026.htm (salario mínimo 2026)
- https://developer.mozilla.org/docs/Web/API/WebCodecs_API (Mediabunny as the muxing option)
