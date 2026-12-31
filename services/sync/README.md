# Raffi Sync

Raffi Sync is the Cloudflare Worker API used by the desktop and web apps for account-backed cloud data.

Production apps use `https://sync.raffi.al` by default.

## Responsibilities

- Sign people in with a 6-digit code sent to their email, using Better Auth mounted at `/auth`.
- Refuse sign-in codes for new addresses that are malformed, disposable, mistyped, or that DeBounce says can't receive mail.
- Verify short-lived session JWTs on every authenticated API request.
- Store accounts, addons, library progress, lists, user settings, and Trakt connections in D1.
- Store profile photos in R2 and serve them from `/avatars`.
- Resolve multi-device edits by update time, including timestamped deletion tombstones and per-episode progress merging.
- Connect TVs with the devices that control them, through one Durable Object per account.
- Provide Trakt device sign-in, refresh, client auth, and scrobble endpoints.
- Resolve stream links whose hosts block browsers. `POST /streams/resolve` follows redirects on an allowlist of hosts and returns the file's address, so the browser streams it directly and no video passes through the Worker.

## Development

```bash
bun install
bun run types
bun run check
bun run test
bun run dev
```

Apply D1 migrations locally:

```bash
bunx wrangler d1 migrations apply raffi-sync --local
```

Apply D1 migrations to Cloudflare:

```bash
bunx wrangler d1 migrations apply raffi-sync --remote
```

## Deployment

Cloudflare Workers Builds deploys `main` from `/services/sync` with `npx wrangler deploy`. Set the build variable `BUN_VERSION=1.4.2` so dependency installation uses a Bun version compatible with the workspace lockfile. Cloudflare's default Bun 1.2.15 rejects it during `bun install --frozen-lockfile`.

Include `/services/sync/*`, `/bun.lock`, `/package.json`, and `/bunfig.toml` in the build watch paths so shared dependency changes also trigger deployment. Keep the lockfile committed and apply any pending D1 migrations before deploying.

## Authentication

Clients sign in in three steps:

1. `POST /auth/email-otp/send-verification-otp` with `{ "email", "type": "sign-in" }` emails a code.
2. `POST /auth/sign-in/email-otp` with `{ "email", "otp" }` returns a long-lived session token. A new email creates an account.
3. `GET /auth/token` with `Authorization: Bearer <session token>` returns a JWT that expires after 15 minutes.

Before step 1 sends a code to an address with no account yet, the Worker screens it. Malformed addresses, disposable domains, and likely typos of big providers (`gmial.com`, `hotmail.con`) are refused with a `400` whose `message` says what's wrong, including a "Did you mean" suggestion for typos. Addresses that pass are checked with [DeBounce](https://debounce.com) when `DEBOUNCE_API_KEY` is set; invalid, spam trap, and disposable results are refused, while accept-all and unknown results go through. Accepted addresses are remembered in D1 for 30 days, and at most `DEBOUNCE_DAILY_LIMIT` lookups (default 100) run per UTC day, so nobody can drain credits by spreading requests across IPs. Past the limit, or if DeBounce errors, times out, or runs out of credits, the address goes through on the local checks alone and a warning is logged, so sign-in never depends on DeBounce. Existing accounts skip screening entirely.

Every other endpoint expects `Authorization: Bearer <jwt>`. The Worker verifies JWTs against the signing keys in D1 and keeps them in memory, so authenticated requests don't need a database lookup. `GET /auth/get-session` returns the profile and also sends a fresh JWT in the `set-auth-jwt` response header. Names are updated with `POST /auth/update-user`, photos with `PUT` and `DELETE /profile/avatar`.

## TV relay

`GET /tv/socket` is the WebSocket that connects a TV to the other devices on the same account. The JWT goes in the second subprotocol, after `raffi-tv`. A TV connects with `?role=tv&id=<device id>&name=<name>`, and a device that controls it with `?role=remote`.

Each account gets its own `TvRelayObject`, a Durable Object that passes messages between its sockets and sleeps while nobody is talking. It tells remotes which TVs are open and tells TVs how many remotes are listening, and it doesn't store anything. TVs ping it every 30 seconds, and one that goes quiet for longer than 95 seconds is dropped.

A TV on the same network also sends its local address and a key through the relay, so the devices can switch to talking to each other directly.

## Configuration

`wrangler.jsonc` declares the D1, R2, email, and Durable Object bindings, plus these variables:

- `BETTER_AUTH_URL`: public URL of the Worker, also used as the JWT issuer and audience
- `EMAIL_FROM`: sender address for sign-in codes, on a domain onboarded to Cloudflare Email Sending
- `TRUSTED_ORIGINS`: comma-separated origins allowed to call the sign-in endpoints from a browser
- `TRAKT_REDIRECT_URI`

Set secrets before deploying:

```bash
bunx wrangler secret put BETTER_AUTH_SECRET
bunx wrangler secret put TRAKT_CLIENT_ID
bunx wrangler secret put TRAKT_CLIENT_SECRET
bunx wrangler secret put DEBOUNCE_API_KEY
```

`DEBOUNCE_API_KEY` is optional. Without it, only the local checks run. Set `DEBOUNCE_DAILY_LIMIT` as a variable to change the daily lookup cap.

For local development, create `.dev.vars`:

```bash
BETTER_AUTH_SECRET=<openssl rand -base64 32>
BETTER_AUTH_URL=http://localhost:8787
```

`wrangler dev` doesn't send email. It prints each sign-in code to the console instead.

Desktop and web can override the API URL with `VITE_RAFFI_SYNC_URL`.
