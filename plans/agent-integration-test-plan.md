# Plan: proving the new API docs work for agent-led integrations

**Goal.** The docs moved to Starlight so that AI coding agents can integrate PonchoPay well. We prove
that by (1) publishing an "Integrate with an AI agent" section with a default prompt, then (2) having
fresh agents, given only that prompt, integrate a small booking platform four ways (raw HTTP in
Python, PHP SDK, Node SDK, browser SDK), and (3) running end-to-end tests against the demo
environment that check every status, edit, refund and cancellation lands as the docs say.

Every gap an agent hits, and every mismatch between what the docs say and what demo or the SDKs do,
is logged and fixed in the docs (or the SDK) before the next phase.

## Delivery order

| Phase | Deliverable | Depends on |
| --- | --- | --- |
| 0 | Agent section + default prompt in the docs, `llms.txt`, SDK page and SDK repo pointers | — |
| 1 | Booking platform ("Poncho Classes") with its e2e suite and a webhook replay harness | 0 (for the contract it exposes) |
| 2 | Integration 1: Python, raw HTTP (no SDK) | 1 |
| 3 | Integration 2: PHP SDK (`ponchopay/pp-php` ^1.6.1) | 2 |
| 4 | Integration 3: Node SDK (`@ponchopay/pp-nodejs` ^2.0.1) | 2 |
| 5 | Integration 4: Browser SDK (`@ponchopay/pp-browser` 1.3.1 hosted) | 2 |
| 6 | Wrap-up: findings report, docs fixes merged, prompt v2 | 2–5 |

Phases 3–5 only need phase 2 finished (so the harness is proven), not each other. Each phase is its
own development pass and its own session.

---

## Phase 0 — "Integrate with an AI agent" docs section

### Pages and placement

- **New page** `src/content/docs/getting-started/ai-agents.mdx` ("Integrate with an AI agent"),
  in the *Get started* sidebar after Introduction.
  - What to give the agent (the prompt, your demo key, your location URN, your webhook and redirect
    URLs) and what to keep from it (production key).
  - The default prompt in a copyable block, with tabs for: **No SDK (any language)**, **Node.js**,
    **PHP**, **Browser + your server**.
  - Links to `llms.txt` / `llms-full.txt` so the agent can load the whole docs in one fetch.
  - "Check the agent's work" checklist = the existing *Before you go live* list, plus the specific
    mistakes we expect (see prompt rules below).
- **Single source for the prompt**: `src/data/agent-prompt.ts` exporting the base prompt and the
  per-SDK additions. The page, the SDK pages, and the test harness in phases 2–5 all read this file,
  so the tests use exactly the published text.
- **SDK pages** (`sdks/nodejs.mdx`, `sdks/php.mdx`, `sdks/browser.mdx`): a short "Using an AI agent?"
  aside near the top that renders that SDK's prompt variant and links to the full page.
- **Introduction** and **index**: one LinkCard to the new page.
- **`llms.txt`**: add the `starlight-llms-txt` integration (pin an exact version) to produce
  `/llms.txt`, `/llms-full.txt` and `/llms-small.txt`. Exclude nothing; check the output includes
  the rendered `<Fields>` tables (they come from `schemas.ts`, so confirm they aren't dropped).
- **SDK repos** (separate PRs, needs your OK): add an `AGENTS.md` and a README section to
  `pp-nodejs`, `pp-php` and `pp-browser` pointing at the docs page and `llms-full.txt`, with the same
  SDK-specific rules. Agents read these when the SDK is installed in `node_modules` / `vendor`.

### Draft default prompt (base)

```text
You are integrating PonchoPay payments into this codebase. PonchoPay takes childcare payments
(card, Pay by Bank, Tax-Free Childcare, Childcare Vouchers) in one hosted checkout.

Docs: https://<docs-host>/llms-full.txt (whole docs, one file). Read it before writing code.
Index: https://<docs-host>/llms.txt

Work against demo first: API base https://demo.ponchopay.com/api/ (SDKs: https://demo.ponchopay.com/).
Ask me for: the demo integration key, the location URN, and the public URL for webhooks
and redirects. Read the key from an environment variable.

Rules:
1. Keep the integration key on the server. Never put it in browser code, logs or the repo.
2. Initiate payments/subscriptions from the server. The response is a 302: read the Location
   header, don't follow it.
3. Give every payment and subscription its own unique metadata and store it against the order.
4. Verify every webhook: HMAC-SHA256 of the raw body with the key, URL-safe Base64 without padding,
   constant-time compare with the `signature` header. Reject with 401 if missing or wrong.
5. Webhooks can repeat and arrive out of order. Skip an `id` you've handled; only move state
   forward. Reply 2xx fast.
6. Update order state only from webhooks, never from the redirect (it's unsigned).
7. Allocate the place on payment_captured; mark paid on payment_completed; reconciled on
   payment_in_bank. Check payment.amount against the order before fulfilling.
8. For subscriptions, store the plan (amount, repetition, ending) yourself; track each scheduled
   payment by payment.id; mark active on recurring_payment_set_up.
9. When validating a redirect's provider_redirect, only follow it if it matches your stored URL.
10. When done, list what you built, which webhooks you handle, and anything in the docs that was
    unclear or that you had to guess.
```

SDK additions (examples): Node — "On pp-nodejs 2.0.0/2.0.1 verify webhooks with `node:crypto`, not
the SDK helpers"; Browser — "Compute the token server-side; the token binds only metadata, so
initiate fixed-price plans from the server"; PHP — "Use `$client->parseCallback($signature,
$rawBody)`." Rule 10 is what feeds our findings log.

### Done when

- Page, SDK asides and `llms*.txt` build and render; links pass the build.
- The prompt text lives in one file and is rendered in four places.

---

## Phase 1 — The booking platform ("Poncho Classes")

A deliberately small app that a provider might run. It owns orders, baskets and memberships and
knows nothing about PonchoPay; each integration is plugged in afterwards.

### Repo and stack

- New repo `~/code/pp-integration-lab` (not inside the docs repo, which deploys to Pages):

  ```text
  platform/          # booking app (TypeScript, Hono, SQLite, server-rendered HTML)
  contract/          # INTEGRATION_CONTRACT.md + OpenAPI for the platform↔integration boundary
  integrations/
    python/  php/  node/  browser/
  e2e/               # Playwright suite, runs against whichever integration is active
  harness/           # webhook replay + docs-schema checker
  findings/          # one log per phase
  ```

- Reuse from `~/code/pp-staging-e2e`: the checkout helpers (`fillCardPaymentDetails`,
  `waitForCheckoutStep`, TFC flows) and admin webhook-log assertions. Move credentials out of code
  into `.env`.

### Catalogue

| Product | Type | Price | Exercises |
| --- | --- | --- | --- |
| Holiday Club day | One-off class | £42.74 | Single line item, card/TFC/voucher |
| Forest School morning | One-off class | £18.50 | Basket with 2+ line items |
| Saturday Swim Club | Monthly membership | £35/month | Subscription |
| Daily test plan | Daily membership, ends after 3 payments | £1/day | Scheduled payments (scenario 20, checked manually) |
| Swim Club registration | Fee added to membership | £15 | `additional_one_time_payment` |

### Platform behaviour

- Parent pages: class list → basket → checkout → order confirmation; membership sign-up.
- Admin pages: orders, memberships, the event log (every webhook received: verified?, duplicate?,
  applied?), and actions: cancel order, refund (full/partial, per payment method), change a payment
  method's amount or type, cancel membership, check location.
- **Platform state machine** (what the e2e tests assert):
  - Order: `pending_payment` → `place_allocated` → `payment_reported` → `paid` → `reconciled`;
    side states `cancelled`, `partially_refunded`, `refunded`, `amount_mismatch`.
  - Membership: `pending` → `card_captured` → `active` → `cancelled`; child list of scheduled
    payments, each with its own order-style state.

### The integration boundary

Each integration is a small service, in its own language, that owns everything PonchoPay-facing.
This lets one platform test four languages, and it's what the agent is asked to build.

- **Platform → integration**: `startCheckout(order)` returns either `{redirect_url}` or (browser
  mode) `{button: {token, urn, amount, metadata, …}}`; `startMembership(plan)`; `cancel`, `refund`,
  `updatePaymentMethod`, `cancelMembership`, `validateLocation`.
- **Integration → platform**: `POST /internal/events` with business transitions
  (`place_allocated`, `paid`, `refunded {amount}`, …) plus the raw webhook for the log.
- **PonchoPay → integration**: webhooks and both redirects land on the integration on a fixed port
  (8100), exposed by one Cloudflare Tunnel. Only one integration runs at a time, so the demo
  account's single webhook URL never changes.

Mapping webhooks to business transitions is the integration's job on purpose: it's the part that
proves the agent understood the lifecycle pages.

### Test layers

1. **Unit tests** for the platform state machine.
2. **Replay harness** (`harness/replay`): builds webhook bodies from the docs' own examples
   (`schemas.ts` via `src/lib/examples.ts`), signs them with the key, and fires them at the active
   integration: valid, bad signature, missing header, duplicate `id`, out of order, resent. Fast,
   offline, deterministic; runs on every integration.
3. **Docs-schema checker** (`harness/schema-check`): every real webhook received from demo is
   compared with the documented schema: missing documented fields, undocumented fields, enum values
   not in the docs, type differences. Anything flagged goes to the findings log.
4. **Live e2e (Playwright, demo)**: the scenario matrix below, driving the platform UI, real demo
   checkout, and the demo admin where needed (Mark in bank, admin cancel/refund).

### Scenario matrix (live e2e)

| # | Scenario | Expected webhooks | Platform end state |
| --- | --- | --- | --- |
| 1 | Validate location | — | Admin shows enabled methods |
| 2 | Card payment, Visa success | captured, completed | `paid` |
| 3 | Card declined | none | `pending_payment` |
| 4 | Basket of 2 classes | captured, completed; line items shown in demo admin | `paid`, amount = sum |
| 5 | Express TFC (Peter Pan) | captured, completed | `paid` |
| 6 | Pay by Bank (Tink user 1) | captured, completed | `paid` |
| 7 | Standard TFC, guarantee on | captured → reported_complete → (Mark in bank) completed, in_bank | `place_allocated` → `payment_reported` → `reconciled` |
| 8 | Voucher, guarantee on | as 7 | as 7 |
| 9 | Voucher: card entered, checkout not finished | captured only; **no** completed | `place_allocated` |
| 10 | Update voucher amount | payment_updated | new amount stored |
| 11 | Change voucher → TFC type | payment_updated; new payment method ID | new ID stored |
| 12 | Partial then full card refund (API) | payment_refunded ×2 | `partially_refunded` → `refunded` |
| 13 | Refund a non-card method | documented error, no webhook | unchanged, error shown |
| 14 | Cancel before a method is chosen | payment_cancelled, empty `payment_methods`, `method: ponchopay` | `cancelled` |
| 15 | Cancel after a method is chosen | payment_cancelled | `cancelled` |
| 16 | Cancel / refund from the demo admin | as 12/15 | as 12/15 |
| 17 | Membership, card | recurring_payment_captured, recurring_payment_set_up | `active` |
| 18 | Membership + registration fee | as 17, plus the fee's payment lifecycle | `active`, fee `paid` |
| 19 | Cancel membership | recurring_payment_cancel | `cancelled` |
| 20 | Scheduled payment taken | captured, completed (subscription metadata) | period `paid` |
| 21 | Redirects | both redirects show status only; tampered `provider_redirect` not followed | no state change |
| 22 | Browser amount tampering (phase 5) | payment webhook with wrong amount | `amount_mismatch`, not allocated |

Scenario 20 is date-driven (the first payment is the next scheduled date). The suite sets up a
**daily** membership that ends after 3 payments; David checks the three scheduled payments and their
webhooks manually over the following days.

### Done when

- `README.md` covers setup: demo account and the settings to turn on, admin login in `.env`, ngrok
  config (stable domain, port 8100), and how to switch the active integration.
- Platform runs locally with a stub integration that returns fixed URLs.
- Unit tests and the replay harness pass against the stub.
- Playwright drives a demo checkout end to end with the shared demo key (no webhooks yet).

---

## Phases 2–5 — The four integrations

### How each integration is built (the actual test of the docs)

1. Start a **fresh agent session** with no access to this repo's source, the SDK source, or our
   conversation. It gets only: the published prompt variant (read from `agent-prompt.ts`), the
   platform repo, `contract/INTEGRATION_CONTRACT.md`, and the docs URL (the built site, served from
   the commit under test; record the SHA).
2. It builds `integrations/<name>/`. We don't help unless it's stuck; every intervention is logged.
3. It reports per rule 10 of the prompt. Its unclear-or-guessed list goes into
   `findings/<phase>.md`.
4. We run the replay harness, then the live e2e matrix, then the schema checker.
5. Each finding is classified: **doc error**, **doc gap**, **ambiguity**, **prompt gap**, **SDK
   bug**, **SDK/doc mismatch**. Docs fixes are made in this repo; SDK bugs are raised on the SDK repo.
6. Re-run with the fixed docs if a finding changed what the agent would build.

Measures we keep per integration: interventions needed, findings by type, matrix pass rate on first
run and after fixes, time to green.

### Phase 2 — Python, no SDK

- FastAPI + `httpx` (with redirects **off**) + `PyJWT`.
- What it proves: the hand-rolled parts of the docs are enough on their own — initiation token,
  management JWT with `sig` claim over the exact body (and over an empty string), webhook
  verification (base64url, no padding), form vs JSON initiation, 302 handling.
- Done when: replay harness + full live matrix (except 22) pass.

### Phase 3 — PHP SDK

- Plain PHP 8.3 (or Slim) + `ponchopay/pp-php` ^1.6.1, PSR-7 requests.
- What it proves: every documented SDK method behaves as the PHP page says, including
  `parseRequest` rejecting zero or multiple `signature` headers and bodies over 2 MiB, and the
  documented exceptions on API errors.
- Extra SDK checks (scripted, not agent-built): call each SDK method directly and compare with the
  reference table.

### Phase 4 — Node SDK

- Node 22 + Hono or Express + `@ponchopay/pp-nodejs` ^2.0.1.
- What it proves: the reference table, the `x-telemetry` header, and the documented 2.0.x webhook
  bug. The test **expects** `isValidCallback` / `parseRequest` to reject genuine demo webhooks on
  2.0.0/2.0.1 and expects the `node:crypto` workaround to accept them. If a fixed release ships,
  the test flips and the docs caveat is updated.

### Phase 5 — Browser SDK

- Hosted `pp-browser.1.3.1.min.js` from demo, `<pp-payment>` and `<pp-subscription>`; server part
  reuses the Node service for the token and webhooks.
- What it proves: the components post the documented fields; validation behaviour on the page
  matches the docs; npm 1.3.2/1.3.3 not hosted (404) as documented; SSR guidance works in one
  framework; scenario 22 (amount tampering is caught by the webhook amount check).

---

## Phase 6 — Wrap-up

- Findings report across all four integrations (what the docs got wrong, what agents guessed, what
  the SDKs did differently), with links to the docs and SDK fixes.
- Prompt v2 in `agent-prompt.ts` based on the guesses agents made.
- Decide whether to keep the lab as a scheduled regression suite (nightly against demo, including
  scenario 20).

---

## What we need before starting

| Need | For | Who |
| --- | --- | --- |
| Own demo provider account with API integration on, all payment methods on, **payment guarantee on**, **bank reconciliation on** | Webhooks, scenarios 7–9, Mark in bank | You / support |
| Demo admin login for the e2e suite (in `.env`, never in code) | Mark in bank, admin cancel/refund | You |
| Cloudflare Tunnel (or ngrok) with a stable hostname | Webhooks to localhost | Me, with your account |
| The docs site built from the commit under test, reachable by the agent (Pages preview or `astro preview` on localhost) | Phases 2–5 | Me |
| PHP 8.3 + Composer, Python 3.12, Node 22 locally | Phases 2–5 | Check on day 1 |

## Decisions (1 December 2026)

1. **Scheduled payments (scenario 20)**: a daily membership ending after 3 payments; checked manually.
2. **SDK repos**: open PRs on `pp-nodejs`, `pp-php` and `pp-browser` when a phase finds a bug.
   (The `AGENTS.md` pointers in phase 0 are in scope too.)
3. **Webhook resend**: done manually from the demo admin when the suite asks for it; the replay
   harness covers duplicates automatically.
4. **Lab repo**: local first (`~/code/pp-integration-lab`), with a README covering setup: the demo
   account and its settings, the admin login (via `.env`), and the ngrok config. A GitHub repo is
   created as part of the full project.
