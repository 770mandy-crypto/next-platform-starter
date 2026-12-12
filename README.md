> **🎙️ Meeting bot (בוט פגישות)** — an AI assistant that joins Google Meet, Zoom and Teams calls: transcribes live, answers out loud when called by name, summarizes, and prepares worksheets and presentations on its owner's behalf and emails them. Open `/meet`. Details: [Meeting bot](#meeting-bot-meet) below.

> **🎬 AI Studio (סטודיו AI)** — one chat that drives the leading AI media services: video generation (Veo, Kling, Hailuo), images (FLUX), music, dubbing into other languages and voice-over (ElevenLabs), and cloud editing (Shotstack). Open `/studio`. Details: [AI Studio](#ai-studio-studio) below.

> **🧭 Maslul AI (מסלול)** — an MVP of an AI that leads a user from goal → plan → execution → result, with approval before any external action. Open `/pilot`. Full Hebrew guide, screenshots and roadmap: [docs/MASLUL.md](docs/MASLUL.md).

# Next.js on Netlify Platform Starter

[Live Demo](https://nextjs-platform-starter.netlify.app/)

A modern starter based on Next.js 16 (App Router), Tailwind, and [Netlify Core Primitives](https://docs.netlify.com/core/overview/#develop) (Edge Functions, Image CDN, Blob Store).

In this site, Netlify Core Primitives are used both implictly for running Next.js features (e.g. Route Handlers, image optimization via `next/image`, and more) and also explicitly by the user code.

Implicit usage means you're using any Next.js functionality and everything "just works" when deployed - all the plumbing is done for you. Explicit usage is framework-agnostic and typically provides more features than what Next.js exposes.

## Deploying to Netlify

Click the button below to deploy this template to your Netlify account.

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/netlify-templates/next-platform-starter)

## Developing Locally

1. Clone this repository, then run `npm install` in its root directory.

2. For the starter to have full functionality locally (e.g. edge functions, blob store), please ensure you have an up-to-date version of Netlify CLI. Run:

```
npm install netlify-cli@latest -g
```

3. Link your local repository to the deployed Netlify site. This will ensure you're using the same runtime version for both local development and your deployed site.

```
netlify link
```

4. Then, run the Next.js development server via Netlify CLI:

```
netlify dev
```

If your browser doesn't navigate to the site automatically, visit [localhost:8888](http://localhost:8888).

## Meeting bot (`/meet`)

Sends an AI participant into a Google Meet, Zoom or Microsoft Teams call. It announces itself
in the chat, transcribes what is said, and when someone says or types its name ("קלוד, מה
סיכמנו?") it answers out loud. It summarizes on request and when the meeting ends, and builds
presentations whose link it posts in the meeting chat.

| Part | Service | Key |
| --- | --- | --- |
| Joining the call, live transcript, chat, playing audio | [Recall.ai](https://www.recall.ai) | `RECALL_API_KEY` (+ `RECALL_REGION`) |
| Answers, summaries, presentations | Anthropic | `ANTHROPIC_API_KEY` |
| The bot's voice | ElevenLabs | `ELEVENLABS_API_KEY` |
| Emailing worksheets and presentations | Resend | `RESEND_API_KEY` + `EMAIL_FROM` |

Without the Anthropic key the bot only transcribes; without the ElevenLabs key it answers in the
meeting chat instead of speaking. The page says which keys are missing.

### Working on the owner's behalf

The form takes the owner's name as it is said in the meeting, and optionally a recipient (a name
and an email address). When someone else in the meeting asks the owner by name to prepare
material ("מנדי, תכין דף עבודה על שניים אוחזין"), the bot says it is the owner's assistant and is
preparing it, writes the worksheet or presentation without leaving the call, emails it to the
recipient, and says so when it is done. The link is posted in the meeting chat as well.

It steps in only for requests to prepare material. A question to the owner, or their name in
passing, is left to the owner: the bot never answers as them. The recipient is whoever the
owner typed for that meeting; the bot does not pick addresses from the conversation. If the
email fails or is not configured, the link in the chat is still shared and the chat says so.

### How it works

- **No process stays in the meeting.** The bot itself runs at Recall. Recall posts each finished
  utterance and chat message to `/api/meet/hook/<meeting>/<token>`; the route acknowledges at
  once and does the work after responding (Recall retries anything slow, and repeats are dropped).
- **Being addressed** is detected locally by name (`lib/meet/engine.js`), so Claude is only
  called when someone is talking to the bot. "Claude?" followed by the question in the next
  sentence works too. One reply runs at a time per meeting.
- **Claude returns JSON in a fixed shape** (`lib/meet/brain.js`): answer, summarize, build a
  presentation, or ignore (the name only came up in passing). The transcript is passed as data,
  not as instructions.
- **Speech**: the answer is synthesized by ElevenLabs and played into the call through Recall's
  Output Audio endpoint. If that fails, the same text is written in the chat.
- **Transcription** defaults to the meeting's own captions (free, near real time, Hebrew
  supported). `RECALL_TRANSCRIPT` switches to ElevenLabs or Deepgram.

### Setup

1. Create a Recall.ai account and API key; set `RECALL_API_KEY` and `RECALL_REGION` on the site.
2. In the Recall dashboard create a workspace verification secret and set it as
   `RECALL_WEBHOOK_SECRET` (recommended; webhook signatures are then verified).
3. Optional: add a dashboard webhook to `https://<site>/api/meet/status-hook` for bot status
   events. Without it, the page refreshes the status itself while it is open.
4. Open `/meet`, sign in, paste a meeting link. In Google Meet the host has to admit the bot.

### Limits to know about

- Replies take a few seconds: transcript, then Claude, then speech. It is a turn-taking
  assistant, not a full-duplex voice agent.
- Presentations and worksheets are shared as a link (chat and email); the bot does not share
  its screen. Their content is written by AI and should be read before it is taught from.
- Material is built inside one serverless request, so it is kept compact when requested live.
- Tested against fixture servers that follow Recall's documented API (`lib/meet.test.mjs`).
  A first live meeting is the real check of the account, region and caption language.

## AI Studio (`/studio`)

A Hebrew, chat-first video studio. Claude acts as the director: it plans the production with
you (script, shot list, storyboard, translations, subtitles) and runs it by calling tools that
drive outside AI services. Every result appears as a card in the "my jobs" panel and updates by
itself until it is ready to play, download or reuse.

| Capability | Tool Claude calls | Provider | Key |
| --- | --- | --- | --- |
| Chat, scripts, storyboards, translation, SRT | (Claude itself) | Anthropic | `ANTHROPIC_API_KEY` |
| Video clips from text, or animating a still | `generate_video` | Replicate (Veo / Kling / Hailuo) | `REPLICATE_API_TOKEN` |
| Images: frames, characters, thumbnails | `generate_image` | Replicate (FLUX) | `REPLICATE_API_TOKEN` |
| Music and songs | `generate_music` | Replicate (MiniMax Music) | `REPLICATE_API_TOKEN` |
| Talking characters: a still + speech → a video where the lips, face, head and hands move with the words; or re-syncing lips in an existing clip | `animate_character` | Replicate (OmniHuman / Sync Lipsync) | `REPLICATE_API_TOKEN` |
| Dubbing a video into other languages, in the original voices | `dub_video` | ElevenLabs | `ELEVENLABS_API_KEY` |
| Narration from a script, in any language | `create_voiceover` | ElevenLabs | `ELEVENLABS_API_KEY` |
| Joining clips with trims, transitions, music, narration and titles | `edit_video` | Shotstack | `SHOTSTACK_API_KEY` |
| Finding earlier results to build on | `list_jobs` | — | — |

The studio works with any subset of keys: the header shows which services are connected, and
the director says which key is missing when a request needs one. All keys are listed in
`.env.example`.

### How it works

- **Nothing waits for a render.** Video and dubbing take minutes, far longer than a serverless
  function may run. Each tool only *starts* a job with the provider and records it
  (`lib/studio/jobs.js`); the page polls `GET /api/studio/jobs`, and that poll is what checks
  running jobs with their provider (at most every 4 seconds per job, however many tabs poll).
- **A manual tool loop** (`lib/studio/chat.js`): Claude answers, any tool calls run on the
  server, their results go back, and it continues — up to 6 rounds per message. Tool inputs are
  validated with Zod before anything is called, and a refused or cut-off turn never runs its
  tools.
- **Cost controls.** Each chat message counts against the existing daily AI quota, and each paid
  provider job against a separate daily job limit (`STUDIO_DAILY_JOB_LIMIT`, default 40). The
  director is told to show a plan and ask before a production needing more than about four paid
  jobs. You need an account (the same one as `/pilot`), and every job is billed by the provider
  to your own account with them.
- **Model slugs are configuration.** Replicate model names change as vendors ship new versions;
  point any slot at another model with `STUDIO_MODEL_VEO`, `STUDIO_MODEL_KLING`,
  `STUDIO_MODEL_HAILUO`, `STUDIO_MODEL_FLUX`, `STUDIO_MODEL_MUSIC`, `STUDIO_MODEL_AVATAR` or
  `STUDIO_MODEL_LIPSYNC` (`owner/name`). The defaults
  in `lib/studio/catalog.js` should be checked against replicate.com before going live, and so
  should the per-model input field names in `lib/studio/providers.js`, since each model's input
  schema is its own.

### Limits worth knowing

- **Media goes in as public links.** Dubbing and editing services download their input by URL,
  so a video on your computer must first be uploaded somewhere that serves it directly.
  Uploading large files through the site itself is not supported (serverless request bodies are
  capped at a few MB).
- **File links are private share links.** Voice-overs and dubs are served from
  `/api/studio/files/{job id}` without signing in, because the cloud editor has to fetch them.
  The id is a random UUID shown only to the job's owner. Anyone who has the link can open the file.
- **Shotstack's free key renders to its sandbox,** which watermarks the output. Set
  `SHOTSTACK_ENV=v1` with a production key for clean video.
- **Talking characters are one line per job.** The director designs the character once, records
  each line as a voice-over, animates each line from the same still, and joins them with
  `edit_video`. The avatar model fetches the voice-over by its file link, so this needs the
  deployed site (a provider cannot reach `localhost`).
- **Rights and consent.** The director is told not to imitate a real person's face or voice
  without consent, and not to dub or re-edit media you don't own or have permission to use.

### Endpoints

```
POST /api/studio/chat          # {message, history} -> NDJSON stream: text, tool, tool_result, job, done
GET  /api/studio/jobs          # the signed-in user's recent jobs (running ones are re-checked)
GET  /api/studio/files/{id}    # a finished voice-over or dub (?download for an attachment)
GET  /api/studio/status        # which providers are connected and which model each slot uses
```

`npm test` covers the studio offline (`lib/studio.test.mjs`): every provider call runs against
a local fixture server, and the tool loop runs against a scripted stand-in for the Claude
client, so no keys or network are needed.

## שוקי — Stock Analyst Bot (`/bot`)

A Hebrew-language stock analysis bot. Enter a ticker and it fetches a year of prices plus
company fundamentals, computes the indicators itself, and returns a weighted 0–100 score,
a buy/hold/sell verdict, and a short spoken-language explanation. Enter several tickers and
it ranks them against each other.

### How the score is built

| Layer | Weight | Inputs |
| --- | --- | --- |
| Technical | 40% | Price vs. MA50/MA200, golden/death cross, RSI(14), MACD, position in the 52-week range, annualised volatility, max drawdown |
| Fundamental | 60% | P/E, PEG, revenue & earnings growth, profit margin, ROE, debt-to-equity, current ratio, P/B, dividend yield |

Each signal produces a `-1..1` verdict which is averaged and remapped onto 0–100, where 50
is neutral. Signals whose input is missing are excluded rather than counted as zero, so a
stock with no fundamentals data still gets a valid technical-only score. The bands are:
72+ קנייה חזקה, 60+ קנייה, 45+ החזקה, 33+ מכירה, below that מכירה חזקה.

Every signal keeps the number it came from, so the UI shows its work rather than just a verdict.

### Market map (`/market`)

A whole-market view: the major indices (S&P 500, Nasdaq, Dow, Russell 2000, TA-125) and all
eleven SPDR sector ETFs, each scored by the same technical engine and ranked strongest to
weakest as a heat map.

The headline number is not just the benchmark. It blends the S&P 500's score with **breadth** —
how many sectors are actually above their 50-day moving average — in equal parts, because an
index carried by two or three sectors is a weaker market than its level suggests. The VIX is
shown as a level with a plain-language reading, and is deliberately excluded from both the
breadth maths and the ranking: it measures fear, so scoring it on the same scale would be
backwards.

Indices and ETFs have no company fundamentals, so this page is technical-only and never
touches the cookie+crumb handshake. Results are cached in memory for 60 seconds; `?force=true`
bypasses it.

### Screenshot analysis (`/upload`)

Drop in a screenshot from a trading app — or just paste it, since that is where a
screenshot usually lives — and get two things at once.

**A reading of the chart in the picture.** Claude describes the trend, patterns and
support/resistance it can see, and lists any figures legible in the image. This half needs
only `ANTHROPIC_API_KEY`, so it works even with no price provider configured at all.

**The full analysis**, when the ticker can be identified, run through exactly the same
pipeline as a typed symbol.

The two are shown as separate things on purpose. One is measured from fetched prices; the
other is an interpretation of a picture, and its numbers were read off an image. They can
legitimately disagree — a stale screenshot, another currency — and the page says which to
trust rather than letting them look equally authoritative.

Some deliberate limits:

- **A low-confidence identification produces no report.** Showing a confident analysis of
  the wrong company is worse than showing the chart reading alone, so the ticker only
  drives the pipeline when the model is reasonably sure, and the page says why when it is
  not.
- **The model's output is never trusted as a symbol.** It goes through the same validation
  a typed symbol does (`lib/resolve-symbol.js`), so a hallucinated string cannot reach a
  provider.
- **Israeli tickers regain their `.TA` suffix** from the detected market, since a
  screenshot shows `TEVA`, not `TEVA.TA`. They always get the chart reading; the full
  report depends on Yahoo, the only provider here with real TASE coverage.
- **Each upload is a paid vision call** against your own Anthropic key. Images are held in
  memory for the request only — never written to disk or logged.

### Scanner (`/scan`)

Scans a curated universe — 25 to 100 large US names, by preset — and ranks every symbol
by its technical score. Results are sortable by a minimum-score slider, and each symbol
deep-links into `/bot?symbol=X` for the full report.

Netlify functions time out at roughly ten seconds, which a hundred-symbol scan will not fit
inside. So the scan is not one long request: the client walks the universe in batches of 12,
publishing results after each one. That keeps every request well within the timeout, shows
progress as it goes, and makes the scan cancellable mid-run. A batch of 12 completes in
under a second against a local fixture.

The universes are hand-written rather than scraped from an index — a constituent list would
go stale and add its own fetch and its own failure mode to every scan. A test asserts that
every symbol in every universe passes validation and has a Stooq mapping, so a bad ticker
fails at `npm test` rather than silently on every run.

### Endpoints

```
GET /api/analyze?symbol=AAPL                 # full report for one symbol
GET /api/analyze?symbol=AAPL&narrate=false   # skip the verbal summary
GET /api/compare?symbols=AAPL,MSFT,NVDA      # ranked comparison, up to 6 symbols
GET /api/market                              # indices + sectors + breadth
GET /api/market?force=true                   # bypass the 60s cache
GET /api/scan?symbols=AAPL,MSFT,…            # technical-only rows, max 12 per call
GET /api/diag                                # per-stage provider connectivity probe
GET /api/setup-status                        # live per-provider configuration check
POST /api/analyze-image                      # {mediaType, data} -> chart reading + report
```

### Configuration

| Variable | Required | Effect |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | For `/upload` | Writes the verbal summary, and powers screenshot reading — `/upload` is the one page that does nothing without it. Every number elsewhere is computed either way. |
| `TWELVEDATA_API_KEY` | On a cloud host | Enables prices where Yahoo and Stooq are blocked. Not needed locally. Free key (800/day) from twelvedata.com. |
| `FINNHUB_API_KEY` | No | Enables fundamentals. Required in practice wherever Yahoo is blocked, which includes most cloud hosts. Free key from finnhub.io. |
| `FUNDAMENTALS_PROVIDER` | No | Pin fundamentals to one provider (`finnhub` or `yahoo`) instead of trying them in order. |
| `FINNHUB_HOST` | No | Point the fundamentals provider at a fixture server for local development or CI. |
| `YAHOO_CHART_HOST` / `YAHOO_QUOTE_HOST` / `YAHOO_COOKIE_HOST` | No | Point the data layer at a fixture server for local development or CI. Defaults to the real Yahoo Finance hosts. |
| `STOOQ_HOST` | No | Same, for the fallback price provider. |
| `PRICE_PROVIDER` | No | Pin prices to one provider (`yahoo` or `stooq`) instead of trying them in order. |

### Running it locally

```bash
npm install
npm run dev          # http://localhost:3000/market
```

**No API keys are needed locally.** From a normal connection Yahoo answers fine and the app
uses it automatically. Copy `.env.example` to `.env.local` only if you want fundamentals or
the Claude-written summary.

This matters because the deployed app is the harder case, not the easier one — see below.

### The datacenter-IP problem

Free financial data is free because it is served to browsers. From a shared cloud IP the same
endpoints behave completely differently, and `/diag` measured all three from Netlify:

| Provider | From a laptop | From Netlify (us-east-2) |
| --- | --- | --- |
| Yahoo | works | `429 Too Many Requests` in 155ms |
| Stooq | works | `200` with a JavaScript browser-verification page, not CSV |
| Twelve Data | works | works — being keyed is exactly why |

So the keyless approach cannot survive a cloud host, and no amount of header tuning changes
that. Prices go through a chain (`lib/prices.js`): **Twelve Data first when a key is set**,
then Yahoo (metadata-rich, fine locally), then Stooq. Each report names the provider that
served it. A genuine 404 does not trigger a fallback — a symbol that does not exist gets the
same answer everywhere.

Yahoo also gets a circuit breaker: one failure takes it out of rotation for ten minutes, so a
seventeen-symbol market map pays its timeout at most once rather than seventeen times. A 404
does not trip it, since a missing symbol says nothing about reachability.

Fundamentals have their own chain (`lib/fundamentals.js`), ordered the **opposite** way:
Finnhub first whenever `FINNHUB_API_KEY` is set, Yahoo only as a fallback. Prices put Yahoo
first because it carries metadata Stooq lacks; fundamentals cannot, because Yahoo's blocked
handshake takes seconds to fail and putting it first would add that delay to every report.

Finnhub's numbers are **not on Yahoo's scale**, and the conversion is the risky part of that
integration: it reports margins, growth and ROE as ready percentages where Yahoo reports
fractions, and debt-to-equity as a ratio (1.45) where Yahoo reports a percentage (145). The
scoring thresholds are calibrated to Yahoo, so `providers/finnhub.js` normalises to that
scale, and a test asserts the same company scores identically through either provider — a
silent mismatch would produce confidently wrong scores rather than an obvious failure.

Limits worth knowing:

- **Stooq has no fundamentals**, and **Finnhub's free tier has no price targets or PEG.**
  Those fields stay null and drop out of the score rather than counting as zero.
- **Stooq has no Tel Aviv mapping.** `^TA125.TA` and `.TA` tickers are declined rather than
  guessed at, so they show as unavailable when Yahoo is unreachable.

`/diag` probes every stage of both providers and prints what the wire returned. It exists
because this failure mode is invisible from a development machine that can reach Yahoo — or,
as here, from one that can reach neither.

Price data comes from Yahoo Finance and needs no API key. Fundamentals go through Yahoo's
cookie+crumb handshake; if that fails the report degrades to technicals only rather than
erroring.

That handshake is the fragile part of the flow, so when it breaks the fundamentals panel
names the stage that failed (cookie, crumb or quoteSummary) and what each Yahoo host
returned, rather than a generic "unavailable". Two things matter for it to work at all:
the cookie request must not follow redirects (Yahoo sets the session cookie on the 30x
itself, and `fetch` only exposes the final response's headers), and every `Set-Cookie` on
that response has to be forwarded, not just the first.

### Tests

```
npm test
```

Covers the indicator math (RSI is checked against Wilder's published worked example), the
scoring engine's behaviour on synthetic up/down trends, symbol validation, and the Yahoo
response parsers against fixture payloads. No network access required.

> The analysis is generated automatically and is not investment advice.

## Stock watchlist (`/stocks`) and market analyst

A watchlist of tickers you choose, saved in the browser. For each stock it shows the latest price, the change against the previous close, the change over a month, three months or a year, the 52-week range and a 30-day sparkline. Quotes come from the existing price providers (`lib/prices.js`), so they may be delayed. It refreshes every minute.

Each row has an **הסבר** button. It asks the market analyst (`market-analyst` in `lib/agents/prompts.js`, also `.claude/agents/market-analyst.md`) to explain the stock with dated facts and sources, the risks, and what would change the picture. The analyst does not give buy, sell or hold verdicts, price targets of its own, or predictions. It says plainly that it is not a licensed adviser.

**Setup:** the explanation needs `ANTHROPIC_API_KEY` set in the environment. Without it, the button shows a clear message instead of failing silently.

**Checking the analyst's answers:**
- `lib/agents/evals/market-analyst.json` holds 30 live check questions, each with what a good answer must and must not do.
- `node lib/agents/evals/run.mjs` runs them against Claude and saves the answers to `market-analyst-results.json`. It needs `ANTHROPIC_API_KEY`.
- `node lib/agents/evals/check.mjs market-analyst-results.json` flags the obvious failures: verdicts, price targets, and facts with no date or link. It does not replace reading the answers.

**Limits:** this is research, not investment advice. Real-time quotes for every market need a paid data licence, which is not included. Giving personal buy or sell recommendations to the public requires a licence from the Israel Securities Authority (or equivalent elsewhere), so the analyst is built not to give them.

## Resources

- Check out the [Next.js on Netlify docs](https://docs.netlify.com/frameworks/next-js/overview/)
