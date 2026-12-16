# Deploying

One container serves the API and the built web app. It needs Postgres and Redis
beside it, and it **refuses to start** without every variable in the required
table below — each of those failures is silent data loss or a security hole if
it degrades instead of stopping.

For the free setup (web on Cloudflare Workers, this container on Cloud Run or
Koyeb, Neon and Upstash) follow [DEPLOY-CLOUDFLARE.md](DEPLOY-CLOUDFLARE.md).
Behind the Worker, also set `REALSESSIONS_TRUST_PROXY=1` and
`REALSESSIONS_PROXY_SECRET` (the same value as the Worker's `PROXY_SECRET`).

## Required

| Variable | Why it is required rather than optional |
| --- | --- |
| `DATABASE_URL` | Progress, metrics, XP and badges. Degrading to memory would lose them on every restart, silently |
| `REDIS_URL` | Interviews in flight, and rate limits. Per-process limits multiply by the number of instances |
| `REALSESSIONS_SESSION_SECRET` | Signs identity cookies. At least 32 characters. An ephemeral one signs everyone out on each restart |
| `RESEND_API_KEY` + `EMAIL_FROM` | Without them password-reset links are printed to the log instead of sent, which is a log full of account-takeover tokens |

Generate the secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`EMAIL_FROM` must be on a domain verified with Resend, or every send is
rejected with a 422.

## Optional

Each of these degrades on its own and says so in the startup line.

| Variable | Missing means |
| --- | --- |
| `DEEPGRAM_API_KEY` | Browser speech recognition instead of streaming transcription |
| `MERCADOPAGO_*` | The paid plan is reachable only by an early-access grant; the app says payments are off rather than offering a broken button |
| `PADDLE_*` | Every country is sold through Mercado Pago in soles. With all six set, readers outside Peru are sold through Paddle at their country's price, in their currency — see `.env.example` for the setup steps and `src/billing/regions.ts` for the prices |
| `USAGE_DEEPGRAM_STT_USD_PER_MIN`, `USAGE_DEEPGRAM_TTS_USD_PER_1K_CHARS`, `USAGE_AZURE_TTS_USD_PER_1K_CHARS`, `USAGE_GOOGLE_TTS_USD_PER_1K_CHARS` | The voice costs in the admin's "Costos de IA" use the vendors' published pay-as-you-go rates (0.0077, 0.03, 0.016, 0.016). Set these when a contract changes them. Model costs need nothing: OpenRouter reports each call's price. The admin role needs `GRANT SELECT ON ai_usage TO mockio_admin;` |
| `REALSESSIONS_FREE_CONVERSATION_MODEL` | No "Free" model choice is offered on the home card's "Adjust". Set an OpenRouter free model id (for example one ending in `:free`) to offer it for practice conversations. Free models are rate-limited and some providers train on what they receive; a turn the free model cannot serve falls back to the standard model |
| `REALSESSIONS_SUPPORT_URL` | The support panel says the link is not set up and shows no button. Set it to your Ko-fi page (`https://ko-fi.com/<your-page>`); only `https://` URLs without credentials are accepted. Donations never unlock features |
| `REALSESSIONS_REVIEWERS` | Nobody can verify contributed questions, so none reach an interview |
| `REALSESSIONS_SITE_URL` | Links in emails point at `http://localhost:5173` |
| `REALSESSIONS_TRUST_PROXY=1` | Set **only** behind a proxy you control. Otherwise any caller can rotate `X-Forwarded-For` and mint unlimited rate-limit identities |
| `B2B_INBOX` | The /instituciones form is mailed to hello@getmockio.com |
| `LTI_PRIVATE_KEY` | A key is made at every boot, so a connected Moodle or Canvas stops trusting Mockio after each restart. Required before connecting any university — see "Connecting a university" below |
| `DEFENSE_DOCENTE_ENABLED` | The plan with a real teacher is not offered or sold. Set to `1` once there are teachers |
| `REALSESSIONS_EARLY_ACCESS_CLOSES_AT` | Early access never closes and the landing page shows no countdown. Set an ISO date (`2026-11-15T23:59:59-05:00`) and the page counts down to it, and the server stops recording new addresses from that moment. Addresses already on the list keep their grant |

## Render (recommended)

`render.yaml` declares the whole stack — a Docker web service, Postgres, and
Redis, wired to each other. Connect the repo in the dashboard and Render reads
it. **No CLI and no local callback**, which is the reason it is the recommended
path: the platform CLIs authenticate through a browser callback with a deadline,
and that is the step that fails when it fails.

Postgres is on a paid tier (`0.1c-256mb`, $6/month) because the free one expires
after 30 days and deletes the data with it — transcripts, progress, XP, badges.
That is not a limit to discover the hard way.

The web service is on `0.5c-512mb` ($7/month) so it stops sleeping after fifteen
minutes idle — a cold start in the middle of an interview loses the candidate at
the worst possible moment.

Redis stays free on purpose. It holds interviews in flight and rate-limit
counters, both of which already expire; eviction under pressure loses nothing
that was not about to lapse.

Every plan identifier is Render's own, named for CPU and memory —
`0.5c-512mb`, `0.1c-256mb`. Not `starter` or `basic-256mb`; neither exists, and
both were in this file until someone opened the plan picker.

Both paid plans require a card on file, which Render asks for in its own
dashboard.

1. render.com → New → Blueprint → connect this repository.
2. Render finds `render.yaml` and shows the three services it will create.
3. It prompts for every secret marked `sync: false`. The four that matter:

   | | |
   | --- | --- |
   | `RESEND_API_KEY`, `EMAIL_FROM` | **Required.** The service will not start without them |
   | `OPENROUTER_API_KEY` | **Required.** No model, no interview |
   | `REALSESSIONS_SITE_URL` | Your Render URL. Unset, every emailed link points at localhost |

   The rest are optional and each degrades on its own. Mercado Pago wants
   `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_PUBLIC_KEY`, `MERCADOPAGO_AMOUNT`
   and `MERCADOPAGO_CURRENCY` together: without the public key the card form is
   skipped and payers are redirected to Mercado Pago's own checkout, and
   without an amount and currency the server refuses to build one at all.
   `MERCADOPAGO_MODE` is required either way — `test` for the sandbox, `live`
   to charge real money. Mercado Pago issues `APP_USR-` credentials for both,
   so the server cannot tell which it was given and refuses to charge until
   it is told. A sandbox says so in the billing panel and in the startup line.
4. Apply. `DATABASE_URL`, `REDIS_URL` and the cookie secret are filled in by
   Render itself.

All three services share a region so Postgres and Redis are reached over the
private network. Redis has an empty `ipAllowList`, so it is not exposed at all.

`REALSESSIONS_TRUST_PROXY=1` is set because Render terminates TLS in front of
the app, which makes `X-Forwarded-For` the real client. It is off everywhere
else on purpose: without a proxy in front, anyone can rotate that header and
mint unlimited rate-limit identities.

After the first deploy, set `REALSESSIONS_SITE_URL` to the real URL and — if you
use Mercado Pago — point its webhook at `https://<your-url>/api/billing/webhook`.

## Railway

```bash
railway login
railway init                       # or: railway link, for an existing project
railway add --database postgres
railway add --database redis

# Railway injects DATABASE_URL and REDIS_URL from the plugins above.
railway variables set \
  REALSESSIONS_SESSION_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")" \
  RESEND_API_KEY="re_..." \
  EMAIL_FROM="Mockio <hello@getmockio.com>" \
  REALSESSIONS_SITE_URL="https://yourdomain" \
  NODE_ENV=production

railway up
```

`railway.json` pins the Dockerfile builder and points the healthcheck at
`/api/voice/config` — a route in front of the authentication gate, so a healthy
container is not reported as unhealthy for want of a cookie.

## Anywhere else

The image is ordinary. Anything that runs a container works:

```bash
docker build -t realsessions .
docker run -p 8787:8787 --env-file .env.production realsessions
```

**Not Cloudflare Workers**, without a rewrite. The server is `node:http`, talks
to Postgres over TCP, and holds WebSockets open for the length of an answer.
Workers would need Durable Objects for the sockets and Hyperdrive for the
database, which is a port rather than a deploy.

## After the first deploy

### EARLY100 launch access

Set `REALSESSIONS_PROMO_CODES=EARLY100:30:100` in the production service.
When the variable is absent, the same code is seeded by default; an explicitly
empty value seeds no codes. Existing codes and redemptions live in Postgres:
restarting or redeploying does not replenish seats or overwrite admin edits.
Removing a code from the environment does not revoke an already stored code.

Students redeem `EARLY100` in **Settings → Plan**, after verifying their email.
It grants 30 days of Premium to at most 100 accounts, once per account.
Before inviting students, check the code's remaining seats and expiry in the
admin, then use a verified test account to check redemption and jury access on
the deployed site. That redemption consumes one real seat.


- Point `REALSESSIONS_SITE_URL` at the real domain, or reset emails link to
  localhost.
- If you use Mercado Pago, set the webhook to
  `https://yourdomain/api/billing/webhook` — it cannot reach localhost, which is
  why the signature path is untestable locally.
- The schema applies itself on boot. Every statement is `IF NOT EXISTS`, so
  there is no migration step and a restart is a no-op.

## Connecting a university (LTI 1.3)

Mockio is an LTI 1.3 tool: a university adds it to Moodle, Canvas,
Blackboard, Brightspace or Sakai, its students open it from their course
already signed in, and graded rehearsals go back to the course gradebook.
Mockio has to be deployed on its public domain first — the university's
platform reads Mockio's keys from it, and Mockio reads theirs.

### 1. Once: the signing key

```sh
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out lti.pem
awk 'NF {printf "%s\\n", $0}' lti.pem   # one line, newlines as \n
```

Paste that line into `LTI_PRIVATE_KEY` in Render and redeploy. Check
`https://www.getmockio.com/lti/jwks` shows one key. Keep `lti.pem` somewhere
safe and never change it: every connected platform has cached its public half.

### 2. In the admin: the institution

Sustentación → **Nueva institución**: its name, seats, full defences per
student, days, and its rubric if it has one. Note the six-letter code.

### 3. In Moodle (Site administration → Plugins → Activity modules → External tool → Manage tools → configure a tool manually)

| Moodle field | Value |
| --- | --- |
| Tool name | Mockio — Sustentación |
| Tool URL | `https://www.getmockio.com/lti/launch` |
| LTI version | LTI 1.3 |
| Public key type | Keyset URL |
| Public keyset | `https://www.getmockio.com/lti/jwks` |
| Initiate login URL | `https://www.getmockio.com/lti/login` |
| Redirection URI(s) | `https://www.getmockio.com/lti/launch` |
| Default launch container | **New window** (the rehearsal needs the microphone, which Moodle's frame does not grant) |
| IMS LTI Assignment and Grade Services | Use this service for grade sync and column management |
| Share launcher's name / email with tool | Always |
| Accept grades from the tool | Always |

Save, then open the tool's **View configuration details** (the list icon).
Moodle shows six values.

Canvas: Admin → Developer Keys → + LTI Key, with the same three URLs, then
install it under Settings → Apps → By Client ID. Canvas shows the Client ID
and the Deployment ID; its issuer is `https://canvas.instructure.com` and its
endpoints are on the school's Canvas domain.

### 4. Back in the admin: the platform

Sustentación → **Conectar plataforma**, with what the platform showed:

| Admin field | Moodle's name for it |
| --- | --- |
| Emisor (issuer) | Platform ID |
| Client ID | Client ID |
| Deployment ID | Deployment ID |
| URL de autenticación | Authentication request URL |
| URL del token | Access token URL |
| URL de claves (JWKS) | Public keyset URL |
| Código de la institución | the code from step 2 |

### 5. Test it

In a course, add an activity → External tool → Mockio, with a grade out of
20. Open it as a student: a new tab opens Mockio, signed in, on the thesis
screen, and the student appears in the institution's cohort in the admin.
Finish a full rehearsal: its grade appears in the course gradebook.

If it fails, the launch page says why (another platform, an unknown
deployment, an expired launch) and the server log has the detail under
`LTI launch refused`.
