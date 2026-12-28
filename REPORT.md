# TruthGuard Onboarding Guide

TruthGuard (folder: `Misinformation-Detection`) is a Next.js 15 web app and REST API. It gives text a credibility score from 0 to 100. It checks language, claims, and links. The engine is rule-based and works offline. An optional Google Fact Check Tools API lookup adds live results for unresolved claims.

---

## 1. Get it running (5 minutes)

Requirements: Node.js 18+ and npm. No database, no login, no required environment variables.

```bash
cd Misinformation-Detection
npm install
npm run dev
```

Open http://localhost:3000. Click **Load sample**, then **Check credibility**.

Production build:

```bash
npm run build
npm run start
```

Run tests:

```bash
npm test
```

Optional live fact check: enable **Fact Check Tools API** in Google Cloud, create an API key, and add it to `.env.local`:

```env
GOOGLE_FACT_CHECK_API_KEY=your_key_here
```

Without a key, no external request is made. With a key, claims the local rules mark `unverified` are sent to Google (max 5 per text, 5 second timeout). Errors fall back to `unverified`.

---

## 2. How a request flows

1. `app/page.tsx` sends `POST /api/analyze` with `{ text, urls }`.
2. `app/api/analyze/route.ts` validates input (text max 50,000 characters) and collects links from the text plus the supplied `urls`.
3. Four modules run:
   - `components/content-analyzer.tsx`: tone, clickbait score, entities, suspicious patterns.
   - `components/fact-verifier.tsx`: extracts up to 8 checkable sentences. Each gets a status:
     - `false` if it matches a misinformation pattern;
     - `verified` if it matches the local reference set;
     - `disputed` if it matches a debated-topic pattern (e.g. COVID-19 origin, masks, vaccine myocarditis);
     - `unverified` if no rule applies;
     - then, if `GOOGLE_FACT_CHECK_API_KEY` is set, Google Fact Check Tools API fills in unresolved claims.
   - `components/source-checker.tsx`: known domain lists plus URL signals for unknown domains. No live page fetch, no WHOIS.
   - `components/credibility-scorer.tsx`: combines content (30%), claims (45%), and sources (25%) into one score. 70+ Reliable, 40–69 Suspicious, below 40 Fake.
4. The page shows the result in four tabs: Overview, Claims, Sources, Details.

API routes: `/api/analyze`, `/api/content-analysis`, `/api/fact-check`, `/api/source-check`, `/api/batch`, `/api/health`, `/api/docs` (JSON docs). Batch takes `{ "texts": ["...", "..."] }`.

Test an endpoint:

```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"text":"Vaccines cause autism. According to a 2024 CDC report, COVID-19 vaccines are safe and effective.","urls":["https://www.reuters.com/"]}'
```

---

## 3. Project map

| Path | Role |
|---|---|
| `app/page.tsx` | Main page: form, results card, tabs |
| `app/api/*/route.ts` | API endpoints |
| `app/globals.css` | Tailwind theme and base styles |
| `components/content-analyzer.tsx` | Language rules |
| `components/fact-verifier.tsx` | Claim rules and optional Google lookup |
| `components/source-checker.tsx` | Domain and URL rules |
| `components/credibility-scorer.tsx` | Weighted score, risk, explanation |
| `components/*-display.tsx` | Result tab views |
| `tests/*.test.ts` | 69 Vitest tests for modules and API routes |

---

## 4. Common tasks

| Goal | Where |
|---|---|
| Add a fact, false pattern, or disputed pattern | `components/fact-verifier.tsx` |
| Add a domain or change its score | `components/source-checker.tsx` |
| Change clickbait or manipulative phrases | `components/content-analyzer.tsx` |
| Change weights, thresholds, or risk text | `components/credibility-scorer.tsx` |
| Change max text length | `MAX_CHARS` in `app/page.tsx` and the API routes |
| Change colors or fonts | `app/globals.css`, `app/layout.tsx` |

After a rule change, run `npm test`. If you change a threshold, update the matching test too.

---

## 5. Limits to remember

- The local lists are small. Unlisted claims are `unverified`, not false.
- Unknown domains are scored from URL signals only (5–75). The site is not fetched.
- A neutral text with no checkable claims and no links scores 59 (Suspicious), because unverified claims count 20 and missing sources default to 50.
- This is a first-pass signal. It does not replace primary sources or professional fact-checkers.

---

## 6. Verification done on 2026-12-28

- `npm run build` succeeded and compiled all routes.
- `npm test` passed: 5 files, 69 tests.
- Local server tests returned expected results for `/api/health`, `/`, `/api/analyze`, `/api/content-analysis`, `/api/fact-check`, `/api/source-check`, `/api/batch`, and `/api/docs`.
- The Google Fact Check Tools integration was tested with a mocked network response only. No live API key was used.
