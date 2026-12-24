# AI proxy security and setup

## Before merging or deploying

Create a **Managed** Cloudflare Turnstile widget that permits `notes.gobinath.com`. Add the GitHub Pages hostname only if it is intentionally used for AI access; it must match a production origin in `src/index.js`. Disable pre-clearance: the application redeems a one-time token for each AI request.

In the Notes GitHub repository, configure:

- Actions **variable** `TURNSTILE_SITE_KEY`: the public widget site key. The site build passes it to Vite as `VITE_TURNSTILE_SITE_KEY`.
- Actions **secret** `TURNSTILE_SECRET_KEY`: the private matching widget secret. Never commit it or paste it into an issue/PR. The Worker workflow uploads it using Wrangler's secret mechanism.
- Keep the existing `GEMINI_API_KEY` Worker secret and deployment credentials. The deployment does not replace the Gemini secret.

The Worker workflow checks that the Turnstile secret exists before deployment. The site workflow requires the public site key before building a production release. Deploy the Worker and rebuild the site together; during a partial rollout, the old client cannot satisfy verification, so AI requests fail closed while the static notes stay available. Do not merge this PR until both values are configured. Local/PR builds can omit the public key, in which case the UI reports temporary unavailability when asked to use AI.

## Controls

- Exact origins for POST and OPTIONS, with `Vary: Origin`. CORS is not authentication.
- 256 KiB actual request-body limit, including streamed requests without Content-Length. Page content and questions have separate validated limits. Only JSON objects are accepted.
- Turnstile Siteverify checks `success`, the origin's hostname and action `study-assistant`, with a ten-second timeout. Missing configuration, verification failure, network errors and budget errors never fall back to Gemini.
- One SQLite Durable Object, selected by the fixed name `study-assistant`, atomically counts attempts across isolates and regions. `AI_DAILY_LIMIT` defaults to 200 per UTC day, including upstream attempts that fail. It stores one aggregate date/count record; no IPs, questions, page content or Turnstile tokens are persisted there. The SQLite migration is in `wrangler.toml` and is compatible with the Workers Free plan, subject to its limits.
- Best-effort per-IP 10/minute and 100/day counters remain in memory. Old entries are pruned and the maps are bounded at 10,000 IPs. These counters are not global, and are not advertised as durable. A saturated map rejects new tracked IPs until expiry, favoring quota protection over availability.
- Gemini has a 30-second timeout. Keep the provider project free-only and enforce provider quotas too. A request count is not a monetary spending cap if the account is later switched to paid billing.
- Logs contain event types/outcomes, not question text, IP addresses or challenge tokens. Cloudflare processes network/browser signals for Turnstile; disclose that separately from analytics.

## Commands and tests

Use Node 24 and npm 11.20 or newer. Both packages have independent `package-lock.json` files, a five-day minimum release age and explicit permitted install scripts.

```sh
# From the Notes repository
npm ci
npm run verify
npm audit

cd worker
npm ci
npm test
npm audit
npx --no-install wrangler deploy --dry-run --outdir dist
```

The offline regression suite mocks Siteverify and Gemini; it does not send paid AI requests. It covers origin lookalikes, wrong content types, invalid shapes, real streamed body limits, missing configuration, failed/replayed/wrong-host/wrong-action challenges, verification outages, daily-budget exhaustion and persistence/reset across object instances. The storage test uses an in-process storage double; atomicity in production comes from Cloudflare's storage transaction API.

After authorized deployment, verify a real challenge in both Q&A and flashcard modes, then a rejected/duplicate token, and inspect public response headers. Confirm no model call occurs on failure. Keep normal certification content readable without JavaScript. Review upstream quotas rather than testing them with load.

## Static-site CSP limitation

GitHub Pages does not apply Cloudflare Pages `_headers`. The VitePress config and standalone cheat sheets therefore include a document CSP. `unsafe-inline` remains necessary for current VitePress bootstrap/standalone event handlers; this is partial hardening rather than a strict script policy. The challenge requires `https://challenges.cloudflare.com` in script/frame/connect sources. Frame-ancestor, nosniff and Permissions-Policy protections require HTTP headers at a compatible serving edge; meta tags cannot enforce those. A hosting/proxy change is a separate infrastructure decision and has not been silently made by this PR.

References: [Turnstile verification](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [Durable Objects free-plan pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Cloudflare Pages headers](https://developers.cloudflare.com/pages/configuration/headers/).
