# TruthGuard — Misinformation Detection

[![License: MIT + No-Claude](https://img.shields.io/badge/License-MIT_%2B_No--Claude-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15.5-black?logo=nextdotjs)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ecb?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tests: Vitest](https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest&logoColor=white)](tests/)

TruthGuard is a web app and REST API that gives text a credibility score from 0 to 100. Paste an article, a social post, or a single claim. TruthGuard checks the language, matches claims against a small local reference set, and reviews any links you include.

**How it works:** the engine is rule-based. It uses small built-in lists of words, phrases, claims, and domains. It does **not** call an AI model. It makes no live page fetch and no WHOIS lookup. If you set `GOOGLE_FACT_CHECK_API_KEY`, claims that the local rules do not resolve are also looked up with the Google Fact Check Tools API. Without a key, the app runs fully offline and sends no requests to external services.

## Contents

- [Architecture](#architecture)
- [Request flow](#request-flow)
- [Claim check flow](#claim-check-flow)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Usage](#usage)
- [API reference](#api-reference)
- [How scoring works](#how-scoring-works)
- [Tests](#tests)
- [Project structure](#project-structure)
- [Known limits](#known-limits)
- [Customization](#customization)
- [Contributing](#contributing)
- [License](#license)

## Architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
        UI["app/page.tsx<br/>Form, result tabs, theme toggle"]
    end

    subgraph Server["Next.js 15 · App Router"]
        API["API routes<br/>analyze, content-analysis, fact-check,<br/>source-check, batch, health, docs"]
        subgraph Engine["Rule-based engine"]
            CA["ContentAnalyzer<br/>tone, clickbait, entities"]
            FV["FactVerifier<br/>claims, local rules"]
            SC["SourceChecker<br/>domain lists, URL signals"]
            CS["CredibilityScorer<br/>weights, risk, explanation"]
        end
    end

    Google["Google Fact Check Tools API<br/>optional, server-side key"]

    UI -->|"POST /api/analyze"| API
    API --> CA
    API --> FV
    API --> SC
    CA --> CS
    FV --> CS
    SC --> CS
    FV -. "unverified claims only, max 5" .-> Google
    API -->|"JSON report"| UI
```

- The app has no database and no login. Submitted text is not saved.
- The four modules in `components/` hold all engine logic. Each one has a unit test file in `tests/`.
- The browser never sees the API key. The server reads it and calls Google only for claims the local rules leave `unverified`.

## Request flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Web page
    participant API as API route
    participant Engine as Analyzer modules
    participant Google as Google Fact Check API

    User->>UI: Paste text and links, click Check credibility
    UI->>API: POST /api/analyze with text and urls
    API->>API: Validate input (text up to 50,000 characters)
    API->>Engine: Start content, claim, and source checks
    Engine->>Engine: Extract up to 8 checkable sentences and all URLs
    Engine->>Engine: Apply local rules first
    opt Claim is unverified and GOOGLE_FACT_CHECK_API_KEY is set
        Engine->>Google: GET /v1alpha1/claims:search
        Google-->>Engine: ClaimReview list (top 3)
    end
    Engine->>Engine: Weight the scores, set classification and risk
    Engine-->>API: Scores, claims, sources
    API-->>UI: JSON response
    UI-->>User: Overview, Claims, Sources, and Details tabs
```

## Claim check flow

```mermaid
flowchart TD
    A["Checkable sentence"] --> B{"Matches a false-claim pattern?"}
    B -->|Yes| C["false · confidence 0.95"]
    B -->|No| D{"Matches a local reference fact?"}
    D -->|Yes| E["verified · confidence from the fact entry"]
    D -->|No| F{"Matches a disputed-topic pattern?"}
    F -->|Yes| G["disputed · confidence 0.75"]
    F -->|No| H["unverified · confidence 0.2"]
    H --> I{"API key set and under 5 lookups?"}
    I -->|Yes| J["Google Fact Check Tools API"]
    J -->|"Review found"| K["verified, disputed, or false"]
    J -->|"No review, error, or timeout"| H
    I -->|No| H
```

The evaluation order is fixed: false-claim patterns, then known facts, then disputed topics, then live lookup. Negated clauses (for example "vaccines do not cause autism") skip the false-claim and disputed patterns.

## Features

- **Content analysis**: tone (neutral, sensational, manipulative), clickbait score, entities, and suspicious patterns.
- **Claim checks**: extracts up to 8 checkable sentences. It matches 5 reference facts, 5 false-claim patterns, and 3 disputed-claim patterns. Other claims are marked `unverified`, not guessed.
- **Source check**: 21 reliable domains (including 2 labeled satire sites), 8 suspicious domains, 5 blocklisted domains, plus URL signals for unknown domains.
- **Credibility score**: weighted mix of content (30%), claim checks (45%), and sources (25%), with a classification, risk level, and next steps.
- **Optional live fact check**: unresolved claims can be looked up with the Google Fact Check Tools API when `GOOGLE_FACT_CHECK_API_KEY` is set. Results show the rating, publisher, and a link to the published fact check.
- **REST API**: full analysis, single-module checks, batch checks, health, and JSON docs.
- **Web interface**: form, tabbed results, light and dark theme. Text is not saved.

## Tech stack

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind CSS v4, shadcn/ui style components
- Vitest for unit tests
- No database and no authentication

## Quick start

### Requirements

- Node.js 18.18 or newer
- npm (or pnpm)

### Run in development

```bash
git clone https://github.com/AyushSingh360/Misinformation-Detection.git
cd Misinformation-Detection
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Click **Load sample**, then **Check credibility**.

### Run the production build

```bash
npm run build
npm run start
```

## Configuration

### Environment variables (optional)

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
- The lookup sends up to 300 characters of the claim, asks for 3 reviews, and times out after 5 seconds.
- If the live lookup fails or times out, the claim stays `unverified`. Analysis never fails because of it.
- The key is read on the server only. Never commit `.env.local`; git ignores `.env*`.

## Usage

### Web interface

1. Paste text into **Story, post or claim** (up to 50,000 characters).
2. Optionally paste source links into **Source links**, one per line. Links in the text are found automatically.
3. Click **Check credibility**, or click **Load sample** for a demo.
4. Read the result tabs: **Overview**, **Claims**, **Sources**, **Details**.

### API reference

| Endpoint | Method | Body | Limits | Description |
|---|---|---|---|---|
| `/api/analyze` | POST | `{ "text": string, "urls"?: string[], "options"?: { "weights"?: {...} } }` | Text up to 50,000 characters | Full analysis |
| `/api/content-analysis` | POST | `{ "text": string }` | Non-empty text | Language and tone only |
| `/api/fact-check` | POST | `{ "text": string }` | Text up to 50,000 characters | Claim checks only |
| `/api/source-check` | POST | `{ "urls"?: string[], "text"?: string }` | 1–20 valid URLs | Source checks only |
| `/api/batch` | POST | `{ "texts": string[], "options"?: {...} }` | 1–10 plain strings | Short result per text |
| `/api/health` | GET | — | — | Health, uptime, and `external_fact_check` status |
| `/api/docs` | GET | — | — | JSON API documentation |

Invalid input returns HTTP 400 with an error message. Unknown routes return 404.

#### Full analysis

```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{"text":"According to a 2024 CDC report, COVID-19 vaccines are safe and effective. A viral post claims 5G networks cause cancer. https://naturalnews.com/","urls":[]}'
```

The response has four top-level parts: `analysis` (score, classification, confidence, breakdown, risk, explanation), `fact_check` (claim counts and per-claim results), `content_analysis` (tone, clickbait score, entities, suspicious patterns), and `source_analysis` (URLs, average reliability, per-source details), plus `metadata`.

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

## How scoring works

```mermaid
pie showData
    title Default score weights (%)
    "Claim checks" : 45
    "Content analysis" : 30
    "Source reliability" : 25
```

1. **Content score** starts at 70. Sensational tone: -20. Manipulative tone: -35. Clickbait score × 0.3 is subtracted. Each suspicious pattern: -8. Neutral tone: +10. The result is limited to 0–100.
2. **Claim score** is the average of verified (100), disputed (40), unverified (20), and false (0). No checkable claims gives 50.
3. **Source score** is the average reliability of the supplied or detected links. No links gives 50.
4. The three scores are combined with weights: 30% content, 45% claims, 25% sources. You can override weights with `options.weights` (keys: `content_analysis`, `fact_verification`, `source_reliability`, `bias_penalty`). Values are scaled by their sum, so any non-zero numbers work.
5. Adjustments: -10 if more than half of the sources are rated left or right bias (`bias_penalty × 100`); -15 if there are more than 3 suspicious patterns. The result is limited to 0–100.

```mermaid
xychart-beta
    title "Points per claim status in the claim score"
    x-axis ["False", "Unverified", "Disputed", "Verified"]
    y-axis "Points" 0 --> 100
    bar [0, 20, 40, 100]
```

| Score | Classification |
|---|---|
| 70–100 | Reliable |
| 40–69 | Suspicious |
| 0–39 | Fake |

## Tests

```bash
npm test
```

The suite has 69 Vitest tests in 5 files. It covers the four analyzer modules (content analyzer, fact verifier, source checker, credibility scorer), the optional live fact-check integration with a mocked network call, and all API routes.

## Project structure

```text
app/
  api/                 API routes
    analyze/           Full analysis
    batch/             Up to 10 texts
    content-analysis/  Tone and language only
    docs/              JSON API docs
    fact-check/        Claim checks only
    health/            Health, uptime, external_fact_check
    source-check/      Source checks only
  fonts/               Local Figtree font and its OFL license
  page.tsx             Main page: form, results, tabs
  layout.tsx           Root layout, theme provider, metadata
  loading.tsx          Loading view
  globals.css          Tailwind theme and base styles
components/
  content-analyzer.tsx         Tone, clickbait, entities, suspicious patterns
  fact-verifier.tsx            Claim extraction and checks (local rules + optional live lookup)
  source-checker.tsx           Domain and URL reliability checks
  credibility-scorer.tsx       Weighted score, classification, risk, explanation
  *-display.tsx                Result tab views
  theme-provider.tsx           Light/dark theme state
  theme-toggle.tsx             Theme switch
  ui/                          Shared UI components
tests/                 Unit and API route tests
lib/utils.ts           Class name helper
```

## Known limits

- The local reference set is small: 5 facts, 5 false-claim patterns, 3 disputed patterns, and a short list of domains. Claims outside the set are `unverified`.
- The live lookup only runs for `unverified` claims. Ratings with no known keyword (for example "No Evidence") map to `disputed`; the screen still shows the published rating and link.
- Unknown domains get a heuristic score from URL signals only (5–75). The site is not fetched.
- A domain score does not describe a single article, only the domain entry.
- Neutral text with no checkable claims and no links scores 59 (Suspicious), because an empty claim score and an empty source score both default to 50.
- This is a first-pass signal. It does not replace primary sources or professional fact-checkers.

## Customization

| Goal | File |
|---|---|
| Add a fact, false pattern, or disputed pattern | `components/fact-verifier.tsx` |
| Add a reliable, suspicious, or blocklisted domain | `components/source-checker.tsx` |
| Change clickbait or manipulative phrases | `components/content-analyzer.tsx` |
| Change weights, thresholds, or risk levels | `components/credibility-scorer.tsx` |
| Change the max text length | `MAX_CHARS` in `app/page.tsx` and the API routes |
| Change colors or fonts | `app/globals.css` and `app/layout.tsx` |

After a rule change, run `npm test`. If you change a threshold, update the matching test too.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [COMMUNITY.md](COMMUNITY.md), and [SECURITY.md](SECURITY.md). For a short onboarding guide, see [REPORT.md](REPORT.md).

## License

TruthGuard uses the **MIT License plus a No-Claude clause**. See [LICENSE](LICENSE) for the full text.

- The MIT terms give everyone the right to use, copy, modify, and share the code.
- The No-Claude clause adds one limit: Claude, and any other AI product or model from Anthropic PBC, may not use or train on this code.
