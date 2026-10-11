# Future Enhancements: Roadmap

I found these by reading the code at commit `1850e4a`, the white-box tests in `server/tests/`, the live black-box report in `tests/blackbox-security.md`, and a few read-only probes of the live site. **None of them are implemented.** This is a plan. Effort: **S** is under half a day, **M** is 1 to 3 days, **L** is a week or more.

## Fix next: correctness and security

| ID | Enhancement | Why it matters | Effort | OS / CS concept | Files affected |
|---|---|---|---|---|---|
| **F1** | Atomic credit deduction and refund | Read-check-save across awaits (`component.controller.js:22-40`, refund `:109-114`) lets parallel `/generate` calls overspend credits (lost update) | S | Race condition, TOCTOU, compare-and-swap | `server/controllers/component.controller.js` |
| **F2** | Atomic payment verification | Status check (`payment.controller.js:72`) and set (`:77-79`) are separate, so a replayed verify credits twice. Known bug TC-V10 (`server/tests/payment.controller.test.js:192-206`) | S | Test-and-set, idempotency, critical section | `server/controllers/payment.controller.js`, `server/models/payment.model.js` (unique index) |
| F3 | Require `email_verified` (and Google provider) in the Firebase token | `auth.controller.js:19-23` trusts any token email. Enabling another provider later would allow account takeover by email | S | Authentication, trust boundary | `server/configs/verifyFirebaseToken.js`, `server/controllers/auth.controller.js` |
| **F4** | Validate component names (`/^[A-Z][A-Za-z0-9]{0,49}$/`) | `component.name` goes into file paths (`:243-252`) and generated JS (`:269-278`), then gets built and published, which allows path traversal and code injection into the npm package. Also blocks `{$ne:…}` objects in `findOne` (`:174`, `:185`) | S | File-system namespace, input validation, injection | `component.controller.js` (save and publish) |
| **F5** | Rate limiting + prompt type and length cap | No limiter in `server/index.js`. Admins skip credits (`:30`). Prompt length is unbounded, and a non-string prompt causes a 500 (`:16`, report LG4/LG5) | S–M | Fair scheduling, starvation, token bucket | `server/index.js`, `component.controller.js` |
| F6 | Generic error messages | Internal errors leak to clients: `auth.controller.js:42`, `isAdmin.js:11`, `payment.controller.js:40,93`, `component.controller.js:153,209,336,358` (report LV4) | S | Information leakage, least privilege | controllers, middlewares |
| F7 | `helmet` + `app.disable("x-powered-by")` + site CSP and X-Frame-Options | Live: `X-Powered-By: Express`, no `nosniff` on the API, no CSP or XFO on the site (report SYS-H1/H3/H4) | S | Protection, defense in depth | `server/index.js`, `client/vercel.json` |
| F8 | Constant-time HMAC compare | `!==` on the signature (`payment.controller.js:59`) can leak timing. Use `crypto.timingSafeEqual` | S | Side channels | `payment.controller.js` |
| F9 | Sandbox the live preview in an `<iframe sandbox>` on a separate origin | AI or admin-authored code runs in the app's origin (`LiveComponentPreview.jsx:60-65`), including public components shown to all users (`Componentspage.jsx:196`) | M | Isolation, protection domains | `client/src/components/LiveComponentPreview.jsx`, new static preview page |
| F10 | Proper client route guards for `/admin`, `/generate`, `/my-components` | Guards use a 600 ms timer (`ComponentGenerator.jsx:57-62`, `AdminDashboard.jsx:347-352`). `navigate()` is called during render (`AdminDashboard.jsx:393-395`). Routes are unguarded in `App.jsx:83-90` | S | Condition variable vs sleep | `client/src/App.jsx`, `userSlice.js`, new `ProtectedRoute.jsx` |
| F11 | Stop exposing owner emails in component lists | `populate("owner","name email")` (`component.controller.js:352`) sends other users' emails | S | Least privilege | `component.controller.js` |
| F12 | Tell the truth on publish | Publish failures are swallowed (`:316-318`), but the UI says "Published to npm successfully!" (`ComponentGenerator.jsx:144`, `AdminDashboard.jsx:142`) | S | Error propagation | `component.controller.js`, both pages |

## Scale

| ID | Enhancement | Why it matters | Effort | OS / CS concept | Files affected |
|---|---|---|---|---|---|
| **S1** | Move npm publishing to a background job (GitHub Actions `workflow_dispatch` or a queue worker) | The Vercel filesystem is read-only and short-lived. `execSync` blocks the event loop (`:294-315`). `sai-ui-comps/` is not deployed | L | Persistence, process creation, producer/consumer | `component.controller.js`, `components.model.js` (publish status), new `.github/workflows/publish.yml` |
| S2 | Pagination + projection for `all-components` and `all-users` | Loads every document, including full `code` (`component.controller.js:351-353`, `user.controller.js:19`) | S–M | Memory limits, demand paging | controllers, `Componentspage.jsx`, `AdminDashboard.jsx` |
| S3 | Code-split the client (`React.lazy` per route) | One 1.28 MB JS bundle (measured live). `recharts` and `react-live` are loaded for every visitor (`App.jsx:6-11`). `@codesandbox/sandpack-react` is a dependency but is never imported | S | Demand paging, lazy loading | `client/src/App.jsx`, `client/package.json` |
| S4 | Timeouts and retries on outbound calls | No axios timeout in `openRouter.js:9-25` or for the cert fetch (`verifyFirebaseToken.js:11`) | S | Bounded waiting | `server/utils/openRouter.js`, `server/configs/verifyFirebaseToken.js` |
| S5 | Co-locate function region with Atlas, and scope the DB middleware | `x-vercel-id: …::iad1` shows US-East compute. DB connect runs before every route, even 404s (`index.js:32-39`) | S | Locality, latency | `server/vercel.json`, `server/index.js` |
| S6 | Single-flight the cert fetch | Concurrent cache misses each fetch certs (`verifyFirebaseToken.js:9-15`). Reuse the `connPromise` pattern | S | `pthread_once`, thundering herd | `verifyFirebaseToken.js` |

## Product features

| ID | Enhancement | Why it matters | Effort | OS / CS concept | Files affected |
|---|---|---|---|---|---|
| P1 | Razorpay webhook (`payment.captured`) | Credits are added only if the browser `handler` runs (`Pricingpage.jsx:70-77`). If the tab closes, the money is taken but no credits are added | M | Asynchronous events, idempotency | new `routes/webhook.route.js`, `payment.controller.js` |
| P2 | Delete and edit own components | There is no delete route, even though the UI imports `TbTrash` (`AdminDashboard.jsx:5`) | S | CRUD completeness | component route, controller, pages |
| P3 | Credit history (ledger) | Only a running balance (`user.model.js:19-23`). A ledger collection makes disputes auditable | M | Journaling (like a journaling FS) | new model, controllers |
| P4 | Accessibility pass | Zero `aria-*` or `alt=` attributes in `client/src`. Navigation uses `<a onClick>` without `href` (`Home.jsx:119,196,413`). The modal closes on double-click of "View docs" (`Auth.jsx:157`) | M | Usability, standards (WCAG) | all pages |
| P5 | Component search and tags on the server | Search is client-side only, over the full list | M | Indexing | model indexes, controller |

## DevOps

| ID | Enhancement | Why it matters | Effort | OS / CS concept | Files affected |
|---|---|---|---|---|---|
| D1 | CI that runs `server/tests` (`node --test --experimental-test-module-mocks`) and the mutation runner on every PR. Live suites run nightly | Tests exist but nothing runs them automatically, and `server/package.json:9-11` has no `test` script | S | Automation, regression | `.github/workflows/ci.yml`, `server/package.json` |
| D2 | Structured logging + error monitoring (pino + Sentry/Logtail) | Logs are scattered `console.log` calls (for example, the whole raw AI response at `component.controller.js:139`), with no request ids | M | Observability, audit logs | `server/index.js`, all controllers |
| D3 | Environment validation at boot | A missing `RAZORPAY_KEY_SECRET` surfaces as a 500 at verify time (test TC-V8). `genToken` swallows errors and returns `undefined` (`token.js:6-8`) | S | Fail fast | `server/index.js`, `configs/token.js` |
| D4 | Fix stale docs | Root `README.md:7-9,28-33` still describes a `lib/` folder that was deleted (commit `b829da7`). `FIREBASE_PROJECT_ID` is read (`verifyFirebaseToken.js:4`) but not listed in the env section (`README.md:92`) | S | Documentation | `README.md` |
| D5 | Preview deployments with test keys | Razorpay test mode and a separate Atlas DB per preview | M | Isolation of environments | Vercel project settings |

---

## How I would implement the top 5 (F1, F2, F4, F5, S1, in bold above)

*Sketches only. None of this is applied to the repo.*

### F1. Atomic credit deduction (compare-and-swap in MongoDB)

```js
// generateComponent
const user = await User.findById(req.userId)
if (!user) return 404
if (user.role === "user") {
  const ok = await User.findOneAndUpdate(
    { _id: user._id, aiCredits: { $gte: 50 } },  // condition evaluated atomically
    { $inc: { aiCredits: -50 } },
    { new: true })
  if (!ok) return 400 "Not enough AI credits"
  remaining = ok.aiCredits
}
const refund = () => user.role === "user"
  && User.updateOne({ _id: user._id }, { $inc: { aiCredits: 50 } })   // atomic add, no stale save()
```

Test: run two `generateComponent` calls with `Promise.all` against a real or in-memory Mongo, and assert that only one succeeds when the balance is 50.

### F2. Atomic, idempotent payment verification (test-and-set)

```js
// after HMAC check (use crypto.timingSafeEqual)
const payment = await Payment.findOneAndUpdate(
  { razorpayOrderId: order_id, userId: req.userId, status: "created" },  // test
  { $set: { status: "paid", razorpayPaymentId: payment_id } },           // set
  { new: true })
if (!payment) {
  const exists = await Payment.exists({ razorpayOrderId: order_id, userId: req.userId })
  return exists ? 200 "Already processed" : 404
}
const user = await User.findByIdAndUpdate(payment.userId,
  { $inc: { aiCredits: payment.aiCredits } }, { new: true })
// schema: razorpayOrderId: { type: String, unique: true }
// optional: wrap both writes in session.withTransaction() — lock order Payment → User
```

This also makes the TC-V10 `todo` test pass. The P1 webhook would call the same function, so the browser path and the webhook path can never double-credit.

### F4. Component-name validation (stop path traversal and code injection)

```js
const NAME_RE = /^[A-Z][A-Za-z0-9]{0,49}$/          // valid React identifier, no "/", ".", quotes
// saveComponent, before any query:
if (typeof name !== "string" || !NAME_RE.test(name)) return 400 "Invalid component name"
if (typeof code !== "string" || code.length > 50_000) return 400
// publishComponent: re-check (old rows may predate validation), then defense in depth:
const dir = path.resolve(libPath, "src/components", name)
if (!dir.startsWith(path.resolve(libPath, "src/components") + path.sep)) return 400
```

### F5. Rate limiting + prompt cap (fair scheduling)

```js
// server/index.js
app.disable("x-powered-by"); app.use(helmet())
import rateLimit from "express-rate-limit"
const perUser = (max) => rateLimit({ windowMs: 60_000, max,
  keyGenerator: req => req.userId ?? req.ip })      // mount after isAuth
// routes: generate → perUser(5)  payment/* → perUser(10)  auth → rateLimit({windowMs:60_000, max:20})
// generateComponent:
if (typeof prompt !== "string" || !prompt.trim()) return 400
if (prompt.length > 2000) return 413 "Prompt too long"
```

Serverless caveat: each instance has its own memory, so in-memory counters are per-instance. For a global limit, use a shared store such as Upstash Redis via `rate-limit-redis`. This is the same reason locks must live in the DB.

### S1. Publish via a background job (move work out of the request)

```
POST /api/component/publish
  → validate admin + owner + name (F4)
  → Component.updateOne({_id}, {publishStatus: "queued"})
  → POST https://api.github.com/repos/<owner>/<repo>/actions/workflows/publish.yml/dispatches
        { ref: "main", inputs: { componentId } }      // GitHub token from env
  → 202 Accepted { status: "queued" }

.github/workflows/publish.yml   (runs on a real VM with a writable disk)
  - checkout sai-ui-comps package
  - node scripts/fetch-component.mjs $componentId   # read code from Mongo (read-only DB user)
  - npm run build && npm version patch && npm publish  (NPM_TOKEN secret)
  - git commit the version bump (persisted!)
  - call back: PATCH component → publishStatus "published", npmVersion

Client polls GET /api/component/:id/status (or shows "queued") instead of claiming success.
```

OS view: the request handler becomes a **producer** that enqueues work, and the CI runner is the **consumer** process. The long, blocking, disk-writing job runs where a persistent file system and long run times exist, and the event loop is never blocked.
