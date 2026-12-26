# LOG — UnGlutened

A running, dated history of what was done, what was decided, and what didn't work.
Newest entries at the top.

---

## 2026-12-26 — Web search in chat via OpenRouter (v1.5.1 "Superman")

Gemini key out of credit, so Buddy search goes through OpenRouter (owner's order). One search per message, run by the server in a separate call that holds only a cleaned query; the answer is written from delimited results; sources stored and shown; 15/user/day in the database; per-user + global off switch. Writes after web text become Save cards (hostile page text cannot change data). A syntax slip in `public/app.js` (unescaped apostrophe) was caught by the 390 px screenshot, fixed, and a parse guard added to the tests. Not run with the real model here (no key available to this session): `scripts/live-search-check.mjs` is ready. Not pushed, not deployed.

---

## 2026-10-07 — Buddy Contract v1 for the OmniBuddy hub (v1.2.1 "Goku")

Added the five contract endpoints, HMAC request verification, the safe-meal card + one-tap act + stateless undo token, memory push (health hypotheses, app_only) and the shared-context block in chat. See STATE.md for the details and the hub-side to-do. 12 new tests pass; the hub's contract-check is 8/8 green against a local instance. Committed locally, not pushed or deployed (open sign-up). SW cache bumped to v7 for the new Settings row.

---


## 2026-06-14 — Text-logged meals get AI-inferred ingredients + allergens (v1.1.8 "Batman")

**Why** (Diogo: "i logged sushi written and it did not suggest allergens — the LLM should guess allergens
from the described food").

**What we did** (built via a workflow: backend + frontend builders against a frozen taxonomy + verifier)
- `lib/vision.js`: added `analyzeMealText({title, description})` — infers the likely ingredients of a
  dish from its name/description (text-only, DeepSeek V4 Flash) and flags allergens/irritants, same
  return shape as `analyzeMeal`, never throws.
- Expanded the flag **taxonomy to the major food allergens** + digestive irritants (20 items): gluten,
  dairy, lactose, egg, soy, peanut, tree_nuts, fish, shellfish, sesame, fructan_onion_garlic, legumes,
  high_fodmap, spicy, caffeine, alcohol, artificial_sweetener, fried_fatty, histamine, other. Kept
  `lib/vision.js` IRRITANT_TYPES and `public/app.js` IRRITANT_TYPES/LABELS identical (verifier-checked).
- `routes/meals.js`: the manual (no-photo) create now calls `analyzeMealText` when the caller didn't
  supply ingredients/flags — so the typed-meal form gets AI analysis. Chatbot-supplied data is left
  untouched; falls back to plain create if the AI errors.
- `public/app.js`: manual-form submit shows a "Working out the likely ingredients…" spinner; the
  expanded allergen toggles appear in the meal-edit grid automatically.
- **Verified end-to-end:** Sushi → fish/soy/sesame (+ rice, nori, raw fish, soy sauce, sesame);
  Pesto → gluten/tree_nuts/dairy/onion-garlic; "Ramen with pork and egg" → gluten/egg/soy/onion-garlic/
  sesame; plain chicken & rice → no flags. UI shows loading → result card with chips. ~5–16s latency
  (DeepSeek), covered by the spinner.

---

## 2026-06-14 — Real PNG home-screen icons for phone install (v1.1.7 "Batman")

**Why** (Diogo: "how can i install the icon and run it on my phone?"). The app was installable, but the
only icon was an SVG — iOS does NOT render SVG for the home-screen icon, so an installed iPhone icon
would have been a screenshot of the page, not the brand mark.

**What we did**
- Generated full-bleed PNG icons (180/192/512) by rendering the brand SVG (rounded corners removed so
  iOS/Android apply their own mask) via headless Chromium → `public/icon-180.png`, `icon-192.png`,
  `icon-512.png`. No image-lib dependency added.
- `index.html`: `apple-touch-icon` → `/icon-180.png` (+ a 192 PNG `rel=icon`). `manifest.webmanifest`:
  PNG icons 192/512 with `purpose: any` + `maskable` (SVG kept as a fallback). `sw.js`: added the PNGs
  to the precache list, cache bumped to v6.
- Install steps (also in STATE.md): iOS Safari → Share → Add to Home Screen; Android Chrome → ⋮ →
  Add to Home screen / Install app.

---

## 2026-06-14 — Editable ingredients (add/remove) in the meal editor (v1.1.6 "Batman")

**What we did** (Diogo: "i still cannot remove ingredients with a single tap or add new ones. same with
irritants in case something is gluten or lactose free but looks otherwise")

- The meal Edit modal now has a full **Ingredients** editor: each ingredient is a removable chip
  (tap × to remove) plus an "Add an ingredient…" box (type + Add / Enter). Saves the updated
  `ingredients` array via `PUT /api/meals/:id` (backend already supported it). Ingredients feed the
  correlation engine, so corrections improve Insights.
- Clarified the existing **irritant toggles** copy ("Tap to flag/unflag — e.g. turn off Gluten if it's
  a gluten-free version") — directly addresses the gluten-free/lactose-free case. (The toggles shipped
  in v1.1.4; Diogo likely hadn't seen them due to the stale-SW bug fixed in v1.1.5.)
- Verified in-browser end-to-end: opened a seeded "Sandwich" (Bread/Cheese/Lettuce, gluten+dairy) →
  removed Cheese, added Tomato, turned Dairy off → saved → persisted as ingredients
  [Bread, Lettuce, Tomato] and irritants [gluten].

---

## 2026-06-14 — Fix "login broken / phantom meals" (SW /api caching) + full feature audit (v1.1.5 "Batman")

**Report** (Diogo): "login is not working, i always have to sign up. but when i sign up with the same
email it still has my meal — either mixing users data or something else is wrong. test every feature!"

**Root cause** — NOT a data leak. A live API diagnostic showed the backend was perfect (login works,
duplicate signup 409s, fresh user sees 0 meals, cross-user GET/DELETE → 404). The real account
(`diogomiguelcaetano@gmail.com`, id 1) had **0 meals in the DB** — yet the app showed a meal. The
**service worker** was caching authenticated `GET /api/*` responses keyed by URL and serving them on any
network failure (Render free-tier cold start). So during a cold start it served a stale `/api/auth/status`
(looks logged-out → "login not working") and a stale `/api/meals` (phantom/old data → "still has my meal").

**Fix (v1.1.5):** `/api/*` + `/healthz` are now **network-only** in the SW — never cached, never served
from cache. Cache bumped to v5 so existing browsers purge the leaked cache on activate. The app's
cold-start "waking up" retry already handles the offline case honestly.

**Full feature audit — 40/40 passed** against live (throwaway accounts, real account untouched):
auth (signup/login/logout/status, duplicate 409, invalid 400, wrong-pw 401, protected 401, cookie attrs);
meals CRUD + photo vision (Gemini) + irritant_flags update; symptoms CRUD + clean date round-trip;
correlations (ready:false honest empty AND ready:true after seeding, gluten=high severity) + doctor
report w/ disclaimer; chatbot add/query/history/clear tools; and **multi-user isolation** (B sees 0 of A's
meals, B GET/DELETE A's meal → 404, A intact, chat history isolated). Also verified in-browser:
signup → logout → login works, and `caches` holds **no `/api` entries** after the fix.

---

## 2026-06-14 — Manual irritant editing via toggle buttons (v1.1.4 "Batman")

**What we did** (Diogo: "we need to be able to change the irritants… cannot do it manually… edit the meal with simple buttons")

- Replaced the meal edit modal's fiddly removable-chips + free-text "Add" control with a **tap-to-toggle
  grid** of the 15 standard irritant types (Gluten, Dairy, Lactose, Onion/garlic, Legumes, High FODMAP,
  Spicy, Caffeine, Alcohol, Sweeteners, Fried/fatty, Egg, Soy, Histamine, Other) plus any custom flag
  already on the meal. Tapping toggles it; selected = amber with a ✓. Saves to `irritant_flags` via the
  existing `PUT /api/meals/:id`.
- Added `IRRITANT_TYPES`/`IRRITANT_LABELS` + `.irritant-toggle` styles in the frontend (mirrors
  `lib/vision.js`). Verified end-to-end: toggled Gluten+Spicy on a meal → saved → persisted
  (`["gluten","spicy"]`) → shown as chips in History. No backend change needed.

---

## 2026-06-14 — Auth screen redesign + add meal from gallery (v1.1.2 "Batman")

**What we did** (Diogo: "the design of the sign in menu is terrible. also meals should be added as photos from the gallery")

- **Redesigned the sign-in / sign-up screen**: soft teal gradient backdrop with blurred glow accents,
  floating logo tile, brand wordmark + tagline, refined card (rounded, soft shadow), larger inputs
  (16px font to avoid iOS zoom), gradient CTA, clearer mode toggle, and a privacy reassurance footer.
  Preserved all the element IDs the auth JS depends on (no JS auth-logic changes; cold-start "waking"
  retry still works).
- **Add meal from gallery**: the photo CTA now offers two buttons — "📸 Take photo" (camera, `capture`)
  and "🖼️ From gallery" (`<input accept=image/*>` with no capture). Both feed the same resize→vision
  pipeline. `initLog` binds both inputs. Verified via Playwright: gallery upload analysed an image to
  "Idli with Sambar and Chutney".
- Also removed `maximum-scale=1` from the viewport meta (restores pinch-to-zoom; minor a11y fix).

**What didn't work / open items**

- Found during live QA: the service worker was **cache-first** for the app shell, so returning
  visitors saw the *old* build (e.g. the pre-accounts passcode login) until a manual reload — the
  cache version wasn't bumped on shell changes. **Fixed (v1.1.3):** switched the shell to
  **network-first** (always fetch the latest when online; cache only as an offline fallback) and
  bumped the SW cache version to v4. Deploys are now picked up immediately. (Verified the server was
  serving the new shell all along — it was purely SW staleness.)

---

## 2026-06-14 — Multi-user accounts (v1.1.1 "Batman")

**What we did**

- Replaced the single shared `APP_PASSWORD` passcode with real **email + password sign-up/login**
  (Diogo's request — "a sign-up menu with email and password… data saved just for them").
- Built via a workflow (3 builders against `AUTH_V2.md` + 2 verifiers incl. a security audit):
  - `users` table (scrypt `password_hash`); `user_id` added to `meals`/`symptoms`/`chat_messages`
    with per-table indexes (idempotent migrate).
  - `lib/auth.js` rewritten: scrypt hash/verify, user-scoped HMAC `ug_session` token, always-on
    `requireAuth` that sets `req.userId`.
  - `lib/store.js`: every data fn takes `userId` first and scopes every query by `user_id`; added
    `createUser`/`getUserByEmail`/`getUserById`. Routes + chatAgent thread `req.userId` everywhere.
  - Frontend: passcode overlay → Log in / Sign up card (email+password, mode toggle, errors);
    Settings shows the account email; cold-start "waking" retry preserved.
- **Security verified** (both verifier agents: "no unscoped queries") and proven by live test:
  account B sees 0 of account A's meals; B's GET/DELETE of A's meal → 404; A's data untouched.
  Auth error cases: duplicate email 409, wrong password 401, short password 400, correct login 200.
- QA'd the UI (Playwright): login screen, signup toggle, account creation, account email in Settings.

**What was decided**

- Auth is now always-on (no optional shared-password mode). Sessions = HMAC-signed cookie encoding
  the user id. `APP_PASSWORD` retired; `SESSION_SECRET` stays set on Render.

**What didn't work / open items**

- `user_id` left nullable (no FK/NOT NULL) — acceptable: clean DB, `requireAuth` guarantees the id,
  every INSERT sets it. Could harden later with NOT NULL + FK.

---

## 2026-06-14 — Built, QA'd, and shipped to production (v1.0.1 → v1.0.3 "Iron Man")

**What we did**

- Ran the build workflow (5 parallel agents from `CONTRACT.md` + 3 integration verifiers) — all
  14 JS files passed `node --check`, verifiers returned ok.
- `npm install`, created local `.env` (real Neon URL, OpenRouter key, `APP_PASSWORD`), booted
  `node server.js` against Neon over 443.
- Full QA (curl + Playwright, mobile viewport) feature-by-feature: auth gate, photo→ingredients
  (Gemini, "Chicken Biryani" + irritant flags), gut check-in (Bristol labels), history with inline
  Edit/Delete, edit modal prefilled, Insights ready-state (gluten/dairy high, rice protective) +
  honest empty state, doctor report (copy/download/print), chatbot query + add + update + delete by
  command (DeepSeek tool-calling).
- Pushed to GitHub (public: dmcaetano/unglutened), created Render web service via API
  (srv-d8nckgpo3t8c73cm6j40, free tier, frankfurt), set env vars, deployed. Live + db:up.
- Re-ran key flows on the live URL (auth Secure-cookie over HTTPS, symptom, DeepSeek chat, Gemini
  vision all 200 when warm). Cleared all test/demo data for a clean alpha start.

**Bugs found & fixed during QA**

- `@neondatabase/serverless@0.10.4` had no `sql.query()` (only tagged templates) → migrate failed.
  Upgraded driver to `^1.1.0` (which has `.query(text, params)`).
- `logged_for` (DATE) round-tripped with a timezone shift (`2026-06-14` → `2026-06-13T23:00Z`).
  Fixed by normalizing DATE columns to a clean `YYYY-MM-DD` string from the Date's LOCAL components
  in `store.normalizeSymptom` (driver ignores custom type parsers on the HTTP path).
- Chatbot "what did I eat today?" returned nothing: `list_meals` with `to="YYYY-MM-DD"` compared
  `eaten_at <= midnight`, excluding same-day meals. Fixed with an end-of-day bound expansion for
  date-only `to` filters on the timestamp column (`store.endOfDayBound`).
- Render free-tier cold start 404s the first request for ~30-60s during wake; the boot silently
  fell through to a broken empty view. Added a resilient `checkAuth()` retry with a "Waking up the
  server…" overlay state that transitions to login once the server responds (verified by stopping
  the server, reloading → waking shown, restarting → auto-recovered to login). Shipped as v1.0.2.

**What didn't work / open items**

- Free-tier cold start remains (acceptable per Track 2); a keep-warm ping would remove it.
- Insights only "ready" after ≥4 gut-log days + an item on ≥3 days — by design (no fabrication).

---

## 2026-06-14 — Initial build (v1 scaffold from CONTRACT.md)

**What we did**

- Created the project as a real Dropbox project folder: `D:\Dropbox\Projects\2026 Claude\UnGlutened`
  with its own `STATE.md` and `LOG.md` (per Dropbox session rules).
- Locked the architecture into `CONTRACT.md` as the single source of truth: hard rules, env-var
  table, DB schema, exact module interfaces, route shapes, frontend spec, and deploy files.
- Split the v1 build across parallel sub-agents, each owning a fixed file list and bound to the
  exact export names / function signatures / route paths / JSON field names in the contract so the
  pieces compose without rework.
- Authored the project documentation set (this agent): `README.md` (what UnGlutened is, features,
  stack, env-var table, local run, deploy-to-Render notes, project layout), `STATE.md`
  (where-I-am / next-action / dated decisions), and this `LOG.md`.
- Other agents authored, per contract: `db.js` (Neon client + schema-qualified `T` map + idempotent
  `migrate()` + `health()`), `lib/` (`store`, `openrouter`, `vision`, `correlate`, `report`,
  `chatAgent`, `auth`), `routes/` (`auth`, `meals`, `symptoms`, `correlations`, `chat`),
  `server.js`, the `public/` PWA, and the deploy files (`render.yaml`, `.gitignore`,
  `.env.example`, `version.json`, `package.json`).

**What was decided** (see STATE.md "Decisions made" for the full dated list)

- Runtime: Node.js 24, CommonJS, no TypeScript/ESM/build step; built-in `fetch` + `crypto`.
- Dependencies frozen to exactly three: `express`, `@neondatabase/serverless`, `dotenv`.
- Database: Neon Postgres over the `@neondatabase/serverless` HTTP driver. Because that driver
  ignores `search_path`, every table reference is schema-qualified via `db.T`; the schema literal
  (`DB_SCHEMA`, default `unglutened`) lives only in `db.js`.
- Shared-DB schema isolation: all tables live inside the `unglutened` schema so the app can share a
  single Neon database with other projects without name collisions; `migrate()` is idempotent.
- AI via OpenRouter: vision = `google/gemini-2.5-flash-lite` (cheap, vision, strict JSON);
  chat + tool-calling = `deepseek/deepseek-v4-flash` (cheap, function tools, text-only). Both ids
  env-overridable.
- "No fabricated data" standard enforced in the correlation engine: `ready:false` + human `reason`
  instead of inventing numbers when there isn't enough data; vision `analyzeMeal` never throws.
- Auth optional and stateless: HMAC-signed `ug_session` cookie, active only when `APP_PASSWORD`
  is set.
- Deploy target: Render free tier (Track 2), region frankfurt, via `render.yaml`, secrets
  `sync:false`. Cold starts accepted for a personal tracker.
- Versioning starts at `1.0.1 "Iron Man"`; bump build +1 every commit.

**What didn't work / open items**

- Nothing run yet — per contract, the orchestrator owns `npm install`, `git`, and starting the
  server. No local boot, migration, or QA has happened at the time of this entry.
- Pending verification (next session): `/healthz` returns `db:'up'` after `migrate()`; full
  qa-protocol five-phase pass (photo/manual log, gut log, history Edit/Delete, insights empty vs
  ready, doctor report, chatbot mutations, password gate, PWA install/offline); then Render deploy
  + live re-run before handing to Diogo for sign-off.
- Watch-list: confirm no hard-coded `unglutened.` literal escaped outside `db.js`; confirm the two
  OpenRouter model slugs resolve on the account (override via env if a slug changed).

## 2026-07-16 — app-face design shell (avengers-assemble pipeline test)
- Built `app-face/`: warm Airbnb-style UI mockup (index.html + face.css + face.js + logo.png) — auth screen
  + 5 tabs (Log/Gut/History/Insights/Chat), all components, empty states, action sheets. NOT wired to backend.
- Pipeline: brief by Fable (chair); HTML/CSS/JS generated by GPT-5.6-sol, logo by GPT image-gen — both on the
  Codex subscription (zero Claude-plan tokens for generation). QA: Playwright — all 5 tabs render, no overflow,
  no console errors (one cosmetic favicon 404).
- Polish backlog: add favicon link; demo login blocks on HTML5 required (add novalidate or prefill for mockup);
  import into Claude Design pending `/design consent`; then wire face into public/ as the real UI.

## 2026-10-07 — v1.3.1 "Naruto": POST /api/buddy/connect
Automatic link by OmniBuddy email (see CONTRACT.md addendum). New `users.email_verified` column. 8 new tests, signature check mutation-tested (2 tests kill it).

## 2026-10-08 — v1.4.3 "Thor": connect-with-login (Buddy Contract v1.1), and a live PK-collision bug found+fixed
Implemented OmniBuddy/sdlc/connect-login-spec.md: POST /api/buddy/connect optional `login:{email,password}`
reusing UnGlutened's own verifyPassword, rate-limited (5/15min per login.email -> 429 too_many_attempts),
401 bad_login on any failure, never creates an account on this path. Renamed hub_refused -> code_rejected.
4 new tests (16 total, green). Live verification surfaced a real pre-existing bug: omni_links.save() only
cleared stale rows by user_id, but the hub reuses link_id on relink, so a relink after unlink collided on
the link_id PK and 502'd with the real error silently swallowed. Fixed lib/buddyHub.js (delete by user_id
OR link_id), added error logging to the connect route, added test/test_buddy_hub_links.js. v1.4.1 -> 1.4.2
(logging) -> 1.4.3 (fix), all three deployed and confirmed live via /api/buddy/health. Full live verification
(wrong/right login, hub "linked" status, brand-new-email auto-create, manual paste-code path, final unlink)
passed against the real hub and a dedicated Supabase hub test account. Commits 4786846, 412170f, e81fab2.

## 2026-10-11 — v1.4.4 "Thor": migrated to Cloudflare Pages + Pages Functions
Render's free tier sleeps idle services (30-60s cold start), timing out OmniBuddy's Buddy Contract
calls. Ported the whole Express app onto Cloudflare Pages Functions, following the StreamBuddy/
SleepBuddy pattern: `functions/api/[[path]].js` catch-all (every /api/* route, same paths/status
codes/JSON shapes) + `functions/healthz.js` (needed its own file — a GET through the /api
catch-all alone falls through to the SPA shell, caught live and fixed before shipping) +
`functions/_lib/*.js` ESM ports of db.js/lib/*.js. Same Neon DB/schema as Render (both point at
the same DATABASE_URL) — existing user rows/scrypt hashes keep working, verified live. Workers
adaptations: the Express version's in-memory replay/throttle Maps (Buddy Contract connect
signature replay + bad-signature/login-failure throttles) moved into three new Postgres tables
(Workers isolates don't persist in-memory state across requests); HMAC signing for the Buddy
Contract moved to Web Crypto (cross-checked byte-for-byte against node:crypto in the new test
file); scrypt password hashing + the session-cookie HMAC stayed on node:crypto under
`nodejs_compat` (confirmed working live, not just compiling); OpenRouter key resolution dropped
the Express version's filesystem-vault fallback (no filesystem on Workers) — reads
OPENROUTER_API_KEY from env (Pages secret) only, same provider/models (Gemini 2.5 Flash Lite,
DeepSeek V4 Flash), no new LLM provider. Secrets copied from the live Render service via the
Render API, piped straight into `wrangler pages secret put` (never written to disk or printed).
Render (srv-d8nckgpo3t8c73cm6j40) is NOT shut down — still serves /api/* and /healthz for any
caller still pointed at it; added a small server.js redirect so a real browser landing on Render
(Accept: text/html, not /api/* or /healthz) 302s to the new Cloudflare URL; API/asset requests are
untouched. Tests: the existing 16-test Express-era suite stayed green unmodified (it tests lib/*.js
directly); added test/test_functions_catchall.mjs (10 new tests) for what changed — no-DB routes,
the auth gate, Web-Crypto/node:crypto HMAC parity — via `functions/package.json` scoping ESM to
functions/ only. Live-verified against the real Neon DB with curl: /healthz (db:"up"),
/api/buddy/health (contract:1), unsigned /api/buddy/card (401), / (real HTML 200), a throwaway
test account's full signup -> login -> /api/meals read -> /api/symptoms write+delete -> real
/api/chat turn (DeepSeek tool-call, real OpenRouter call) — test data cleaned up after. New live
URL: https://unglutened.pages.dev. Not done: OmniBuddy hub's own registration of UnGlutened's base
URL (a separate project) still points at Render — flagged as a follow-up, out of scope here.
