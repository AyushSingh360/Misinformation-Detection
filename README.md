# TruthGuard — Misinformation Detection

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

TruthGuard is a web app and REST API that gives text a credibility score from 0 to 100. Paste an article, a social post, or a single claim. TruthGuard checks the language, matches claims against a small local reference set, and reviews any links you include.

**How it works:** the engine is rule-based. It uses small built-in lists of words, phrases, claims, and domains. This build does **not** call an AI model. It makes no live page fetch and no WHOIS lookup. If you set `GOOGLE_FACT_CHECK_API_KEY`, claims that the local rules do not resolve are also looked up with the Google Fact Check Tools API. Without a key, the app runs fully offline and sends no requests to external services.

## Features

- **Content analysis**: tone (neutral, sensational, manipulative), clickbait score, entities, and suspicious patterns.
- **Claim checks**: checkable sentences are matched to 5 reference facts, 5 false-claim patterns, and 3 disputed-claim patterns. Other claims are marked `unverified`, not guessed.
- **Source check**: 21 reliable domains, 8 suspicious domains, 5 blocklisted domains, plus simple URL signals for unknown domains.
- **Credibility score**: weighted mix of content (30%), claim checks (45%), and sources (25%), with risk level and next steps.
- **Optional live fact check**: unresolved claims can be looked up with the Google Fact Check Tools API when `GOOGLE_FACT_CHECK_API_KEY` is set.
- **REST API**: full analysis, single-module checks, batch checks, health, and JSON docs.
- **Web interface**: form, tabbed results, light/dark theme. Text is not saved.

## Tech stack

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind CSS v4, shadcn/ui style components
- Vitest for unit tests
- No database and no authentication

## Quick start

### Requirements

- Node.js 18 or newer
- npm (or pnpm)

### Run in development

```bash
git clone https://github.com/AyushSingh360/misinformation-detection.git
cd misinformation-detection
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Run the production build

```bash
npm run build
npm run start
```

## Environment variables (optional)

No environment variables are required. The app runs offline without any of them.

| Variable | Default | Purpose |
|---|---|---|
| `GOOGLE_FACT_CHECK_API_KEY` | unset | API key for the Google Fact Check Tools API. When set, claims the local rules mark `unverified` are sent for live lookup. |
| `GOOGLE_FACT_CHECK_LANGUAGE` | `en` | Language code passed to the live fact-check lookup. |

To get a key: enable **Fact Check Tools API** in a Google Cloud project, create an API key, and put it in `.env.local`:

```env
GOOGLE_FACT_CHECK_API_KEY=your_key_here
```

Notes:

- Local rules run first. Live results only fill in claims the local rules do not cover (at most 5 lookups per text).
- If the live lookup fails or times out, the claim stays `unverified`. Analysis never fails because of it.
- The key is read on the server only.

## Usage

### Web interface

1. Paste text into **Story, post or claim** (up to 50,000 characters).
2. Optionally paste source links into **Source links**, one per line. Links in the text are found automatically.
3. Click **Check credibility**, or click **Load sample** for a demo.
4. Read the result tabs: **Overview**, **Claims**, **Sources**, **Details**.

### API endpoints

| Endpoint | Method | Body | Description |
|---|---|---|---|
| `/api/analyze` | POST | `{ "text": string, "urls"?: string[], "options"?: { "weights"?: {...} } }` | Full analysis |
| `/api/content-analysis` | POST | `{ "text": string }` | Language and tone only |
| `/api/fact-check` | POST | `{ "text": string }` | Claim checks only (max 50,000 characters) |
| `/api/source-check` | POST | `{ "urls"?: string[], "text"?: string }` | Source checks only (max 20 links) |
| `/api/batch` | POST | `{ "texts": string[], "options"?: {...} }` | Up to 10 texts |
| `/api/health` | GET | — | Health status and uptime |
| `/api/docs` | GET | — | JSON API documentation |

#### Full analysis

```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"text":"According to a 2024 CDC report, COVID-19 vaccines are safe and effective. A viral post claims 5G networks cause cancer. https://naturalnews.com/","urls":[]}'
```

#### Single modules

```bash
curl -X POST http://localhost:3000/api/content-analysis \
  -H "Content-Type: application/json" \
  -d '{"text":"Shocking! You wont believe this miracle cure!"}'

curl -X POST http://localhost:3000/api/fact-check \
  -H "Content-Type: application/json" \
  -d '{"text":"Vaccines cause autism."}'

curl -X POST http://localhost:3000/api/source-check \
  -H "Content-Type: application/json" \
  -d '{"urls":["https://www.reuters.com/","https://naturalnews.com/"]}'
```

#### Batch check

Send an array of plain strings in `texts` (not objects):

```bash
curl -X POST http://localhost:3000/api/batch \
  -H "Content-Type: application/json" \
  -d '{"texts":["The Earth is flat.","According to NASA, the Earth is approximately 4.5 billion years old."]}'
```

Invalid input returns HTTP 400 with an error message. Unknown routes return 404.

## How scoring works

1. **Content score** starts at 70. Sensational tone: -20. Manipulative tone: -35. Clickbait score × 0.3 is subtracted. Each suspicious pattern: -8. Neutral tone: +10.
2. **Claim score** is the average of verified (100), disputed (40), unverified (20), and false (0). No checkable claims gives 50.
3. **Source score** is the average reliability of the supplied or detected links. No links gives 50.
4. The three scores are combined with weights: 30% content, 45% claims, 25% sources. You can override weights with `options.weights` (keys: `content_analysis`, `fact_verification`, `source_reliability`, `bias_penalty`).
5. Adjustments: -10 if more than half of the sources are rated left or right bias; -15 if there are more than 3 suspicious patterns.

Classification: **70–100 Reliable**, **40–69 Suspicious**, **0–39 Fake**.

## Known limits

- The local reference set is small: 5 facts, 5 misinformation patterns, 3 disputed patterns, and a short list of domains. Claims outside the set are `unverified`.
- Unknown domains get a heuristic score from URL signals only (5–75). The site is not fetched.
- A domain score does not describe a single article, only the domain entry.
- This is a first-pass signal. It does not replace primary sources or professional fact-checkers.

## Tests

```bash
npm test
```

The test suite covers the four analyzer modules (content analyzer, fact verifier, source checker, credibility scorer), the optional live fact-check integration with a mocked network call, and all API routes.

## Project structure

```text
app/
  api/                 API routes (analyze, batch, content-analysis, fact-check, source-check, health, docs)
  page.tsx             Main page: form, results, tabs
  layout.tsx           Root layout, local font, theme provider
  globals.css          Tailwind theme and base styles
components/
  content-analyzer.tsx         Tone, clickbait, entities, suspicious patterns
  fact-verifier.tsx            Claim extraction and checks (local rules + optional live lookup)
  source-checker.tsx           Domain and URL reliability checks
  credibility-scorer.tsx       Weighted score, classification, risk, explanation
  *-display.tsx                Result tab views
  ui/                          Shared UI components
tests/                 Unit and API route tests
lib/utils.ts           Class name helper
```

## Customization

| Goal | File |
|---|---|
| Add a fact, false pattern, or disputed pattern | `components/fact-verifier.tsx` |
| Add a reliable, suspicious, or blocklisted domain | `components/source-checker.tsx` |
| Change clickbait or manipulative phrases | `components/content-analyzer.tsx` |
| Change weights, thresholds, or risk levels | `components/credibility-scorer.tsx` |
| Change the max text length | `MAX_CHARS` in `app/page.tsx` and the API routes |
| Change colors or fonts | `app/globals.css` and `app/layout.tsx` |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [COMMUNITY.md](COMMUNITY.md).

## License

MIT. See [LICENSE](LICENSE).
