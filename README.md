# CompetitorPulse

Tracks competitor product listings over time. Every poll is stored, and when a listing changes in a way
that matters, an LLM explains the change in plain English.

> *"Acme CRM dropped its price from $39/mo to $29/mo."*

**Stack:** Node.js 24 + TypeScript, Express 5, PostgreSQL 16 with TypeORM migrations, React 19 + Vite +
TanStack Query, nginx, Docker Compose.

---

## Run it

### With Docker (one command)

```bash
docker compose up --build
```

Open **http://localhost:8080** and track `acme-crm`, `north-analytics` or `ferry-pay` (ids in the demo data).

This starts everything: Postgres, a one-off `migrate` job, the provided **listing source** (`:4002`), the
provided **mock LLM** (`:4001`), the API (`:3000`) and the web app (`:8080`). Polling runs every 30 seconds
in this setup so changes show up quickly.

Make something happen through the source's control endpoints:

```bash
curl -X POST localhost:4002/control/advance -d '{}'                    # every listing moves to its next version
curl -X POST localhost:4002/control/configure -d '{"failNext": 3}'      # next 3 requests fail with 5xx
curl -X POST localhost:4001/control/configure -d '{"failNext": 10}'     # LLM outage: summaries fail, polls don't
```

Stop with `docker compose down` (add `-v` to delete the database).

**Scaled mode** (3 API instances behind nginx; one elected leader runs the background jobs):

```bash
docker compose -f docker-compose.yml -f docker-compose.scale.yml up --build
```

### Without Docker

Needs Node.js 22+, Python 3 and PostgreSQL 14+.

```bash
createdb competitorpulse
createdb competitorpulse_test                 # only for the tests
cp api/.env.example api/.env                  # edit DATABASE_URL if your Postgres differs
(cd api && npm install) && (cd web && npm install)
```

In four terminals:

```bash
node files/listing-source/listing-source-server.mjs     # source on :4002
python3 files/mock-llm/mock-llm-server.py              # mock LLM on :4001
cd api && npm run dev                                    # API on :3000 (applies migrations on start)
cd web && npm run dev                                    # UI on http://localhost:5173 (proxies /api)
```

### Tests

```bash
cd api && npm test      # unit + integration (real Postgres test DB; the source and the LLM are faked at their ports)
cd web && npm test
```

---

## Configuration

Docker reads [`.env.docker`](.env.docker); a git-ignored `.env` next to it overrides any value
(template: [`.env.example`](.env.example)). Local runs read `api/.env` (template:
[`api/.env.example`](api/.env.example), where every variable is explained). The API refuses to start and lists
every missing or invalid variable.

### Pointing at a different data source

```bash
SOURCE_BASE_URL=https://your-instance.example.com
```

Put it in `.env` (Docker) or `api/.env` (local). The backend only talks to the source over HTTP: it never
reads `listings.json` or imports the source's code.

### Which LLM

By default the **provided mock LLM** (no key needed; it echoes what it receives, which proves the real change
is sent). Any OpenAI-compatible Chat Completions API works by changing three variables:

| Provider             | `LLM_BASE_URL`                          | `LLM_API_KEY` | `LLM_MODEL`   |
| -------------------- | --------------------------------------- | ------------- | ------------- |
| Mock (default)       | `http://mock-llm:4001/v1`               | `mock-key`    | `mock-llm`    |
| OpenAI               | `https://api.openai.com/v1`             | `sk-...`      | `gpt-4o-mini` |
| Ollama (on the host) | `http://host.docker.internal:11434/v1`  | `ollama`      | `llama3.2:3b` |

Other useful settings: `POLL_INTERVAL_SECONDS`, `SOURCE_RATE_LIMIT_PER_SECOND`, `LLM_DAILY_CAP`,
`LLM_TIMEOUT_MS`, `LLM_MAX_ATTEMPTS`, `RETENTION_DAYS`.

---

## API

The required contract, plus fields and endpoints that help the UI:

| Method & path                         | Returns                                                                                   |
| ------------------------------------- | ----------------------------------------------------------------------------------------- |
| `GET /api/competitors`                | `[{ id, sourceStatus, everListed, lastPolledAt, lastChangedAt, changedInLast24h }]`       |
| `POST /api/competitors {id}`          | `201` with the competitor; `422 unknown_at_source`, `409 already_tracked`, `400 invalid_id` |
| `DELETE /api/competitors/:id`         | `204`; `404 not_tracked`                                                                  |
| `GET /api/competitors/:id/snapshots`  | One entry per poll, newest first (`?limit=` up to 500, `?before=<id>` for older pages)    |
| `GET /api/llm-usage`                  | `{ day, calls, cap }` for today (UTC)                                                     |
| `GET /api/events`                     | Server-Sent Events: `poll.recorded`, `summary.updated`                                    |
| `GET /healthz`, `GET /readyz`         | Liveness; readiness (database reachable)                                                  |

A snapshot has the required fields (`fetchedAt`, `title`, `tagline`, `price`, `description`, `changed`,
`summary`) plus `outcome`, `changes` (field-by-field diff), `summaryStatus`, `summaryUnavailableReason`,
`summaryError` and `error`. Listing fields are `null` for polls that brought back no listing.

---

## How it works

```
             ┌───────────── leader instance only ─────────────┐
 Postgres ──▶│ poll job ──▶ rate limiter ──▶ listing source    │
 (queue)     │    │ normalize → compare → store poll           │
             │    └─ change? queue summary (same transaction)  │
             │ summary job ──▶ cache? ──▶ daily cap ──▶ LLM     │
             │ retention job (hourly, 90 days)                 │
             └─────────────────────────────────────────────────┘
 every instance: REST API + LISTEN/NOTIFY → SSE to browsers
```

- **The database is the queue.** Each competitor has `next_poll_at`. The poll job claims due rows with
  `FOR UPDATE SKIP LOCKED` and a lease, so two workers never poll the same competitor and a crashed worker's
  rows come back after the lease. Summaries work the same way.
- **One leader.** All instances serve the API; a Postgres advisory lock elects one to run the jobs. If it
  dies, its connection (and lock) goes with it and another instance takes over within `LEADER_CHECK_MS`.
- **Live UI.** Writes publish `pg_notify` inside their transaction, so an event only goes out if the write
  committed. Every instance relays events to its browsers over SSE; the UI refetches what changed.

Code layout: `api/src/modules/<feature>/` (`competitors`, `source`, `polling`, `summaries`, `events`,
`maintenance`), each with its own controllers, services, repositories, entities and tests in
`__test__/{unit,integration}`.

---

## Decisions (and what I considered instead)

**What counts as a change.** Only the four listing fields, compared after normalization: HTML entities
decoded, whitespace collapsed, and prices parsed into amount + currency + period, so `$39/mo`,
`$39 / month`, `USD 39 per month` and `$39.00/mo` are the same price (`Free`, `Free forever` and `$0/mo` too).
Everything else in the response (request ids, promo banners, viewer counts, key order) is ignored. A listing
with a missing, `null` or empty field is stored as an **incomplete** poll and not compared, because a
half-broken response would otherwise look like a real change (and cost an LLM call). *Considered:* filling
the gap from the previous version — rejected because it hides a field that was really removed; the price for
that choice is that a field removed for good shows up as repeated "incomplete" polls.

**History storage.** Two tables: `listing_versions` stores the content once per distinct version, `polls`
stores one small row per poll (time, outcome, version, error). That keeps "no change" and failed polls in the
timeline at a fraction of the size of a full snapshot per poll. *Considered:* one full row per poll (simpler,
but the full listing text repeated on every poll) and storing only changes (smaller, but loses the unchanged and
failed polls the brief asks to show).

**Rate limit.** One global token bucket at 4 requests/s (below the source's 5), spaced evenly instead of in
bursts. A `429` pauses *all* requests for its `Retry-After` and the same poll retries up to 3 times; after
that the poll is stored as failed and retried in `POLL_RETRY_SECONDS`. Requests have a 10 s deadline covering
headers and body, because the source sometimes never answers. *Considered:* a limiter shared through Postgres
or Redis — not needed while only the leader polls (the only other requests are the rare checks when a user
adds an id).

**Unknown ids.** Adding an id asks the source first (ahead of queued polls). `200` → tracked. `404` →
rejected with "the source does not list this id right now", most likely a typo. No answer (timeout, `5xx`,
`429`) → tracked as **unverified**, and the first poll decides; if the source keeps answering `404` for an id
it never listed, the list shows "Never found at source" so the user can remove it. *Considered:* rejecting
whenever the source can't answer — simpler, but this source fails often enough that valid ids would be
refused.

**LLM integration.** A change queues a pending summary in the same transaction as the poll, and a separate
job calls the LLM, so a slow or broken LLM can never lose or block a poll. What the user sees:

| Situation                               | Timeline shows                                                        |
| --------------------------------------- | --------------------------------------------------------------------- |
| Waiting / slow (15 s timeout, retried)  | "Generating AI summary…"                                              |
| Failed 4 times, or rejected the request | "the LLM failed" + the field-by-field change                          |
| Empty, cut off or far too long answer   | "the LLM answer could not be used" + the field-by-field change        |
| Daily cap reached                       | "the daily LLM call limit was reached" + the field-by-field change    |
| First poll / no change / no listing     | Says so                                                               |

**LLM cap.** Every call, retries included, takes one slot from a per-day counter in Postgres in a single
atomic statement, so the cap holds across instances. Summaries are cached by (previous content, new content,
model), so the same change seen again costs nothing. When the cap is reached the change is marked and shown
as a plain diff; it is **not** summarised the next day, which would start that day already in debt.

**The production numbers don't fit together.**

- *Polling:* 6,000 competitors every 15 minutes is 6.7 requests/s; the source allows 5. Even using 100% of
  the limit, the shortest possible cycle is 20 minutes, with nothing left for retries. With the 4 req/s budget
  the honest default is **every 25 minutes**. Better: poll by priority — e.g. 1,000 competitors that changed
  recently or matter most every 15 minutes (1.1 req/s) and the other 5,000 every 30 minutes (2.8 req/s), 3.9
  req/s in total — or negotiate a higher limit or a bulk endpoint with the source.
- *LLM:* 2,000 calls a day is one summary per three competitors per day. Normalization, the cache and the
  plain-diff fallback keep it from breaking anything; next steps would be summarising several changes in one
  call and template text for simple changes (a price-only change doesn't need an LLM).
- *History:* 6,000 × 96 polls/day × 90 days ≈ 52 million poll rows. They are small, but at that size I'd
  partition `polls` by month and drop whole partitions instead of the batched `DELETE` the retention job
  does now.

---

## Left out on purpose

- Authentication (the brief assumes one internal user).
- Priority-based polling and month partitioning (described above, not built).
- A rate limiter shared across instances (only the leader polls).
- Batching several changes into one LLM call.
- "Load older" in the UI: the API pages with `?before=`, the timeline shows the latest 100 polls.
- Component tests for the frontend (its logic lives in tested helpers).
- Cloud deployment (bonus).

---

## AI tools

- **Claude Code with Claude Opus 5.5**, high effort for planning (reading the brief, working out the
  decisions above, planning the commit-by-commit build) and medium effort for implementation.
- **A separate, independent Claude Code session** with a dedicated skill to test and debug the result,
  so the review wasn't anchored on the session that wrote the code.
- **Manual checks in the browser:** tracking and removing competitors, the timeline states, and live
  updates while injecting failures through the source's and mock LLM's control endpoints.

**Where I changed what the AI proposed: ids the source doesn't know.** The AI's first proposal for an id
the source can't confirm (timeout, `5xx`, `429`) was to "add it anyway and let the poller sort it out". I
pushed back, because that left open what the user actually sees if the id is a typo. We pinned it down
together:
- A clear `404` is rejected right away.
- Only a non-answer adds the id, as **unverified**, with its first poll due at once.
- An id the source keeps answering `404` for, and has never listed, is flagged **"Never found at source"**
  in the list instead of being deleted automatically. A `404` can also mean "delisted for now", so the
  user decides.

**Other decisions I made between options the AI laid out:**
- Every poll is stored, unchanged and failed ones included, as the brief's 90-day history asks, instead of
  only the changes.
- The UI follows the assignment's reference screens.
