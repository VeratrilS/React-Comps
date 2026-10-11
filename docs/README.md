# React-Comps Docs

These docs explain React-Comps for interviews. Every claim about the code cites `file:line`, and the line numbers match the `main` branch at commit `1850e4a`.

| File | What it is for | Read time |
|---|---|---|
| [README.md](README.md) (this file) | One-page overview: architecture and the life of a request | 5 min |
| [os-concepts-in-react-comps.md](os-concepts-in-react-comps.md) | Operating-systems syllabus topics mapped to real places in this code | 10 min |
| [future-enhancements.md](future-enhancements.md) | Prioritized roadmap with sketches for the top 5 items | 8 min |

Related material written separately (not part of this folder): `tests/blackbox-security.md` (black-box and security test report), `tests/live/*.mjs` (live API suite), `server/tests/*.test.js` (white-box unit tests using `node:test`).

---

## How React-Comps works (one page)

**What it does.** A user signs in with Google and types a prompt like "a pricing card with a glow". The server asks an LLM (DeepSeek through OpenRouter) for a React component, returns its JSX, and the browser renders a live preview. Each generation costs 50 AI credits. New users get 150 free credits (`server/models/user.model.js:19-23`), and they can buy 200 more for ₹99 through Razorpay. Admins can mark components public and publish them to the npm package `sai-ui-comps`.

### Architecture

```mermaid
flowchart LR
    B[Browser<br/>React 19 SPA + Redux] -->|HTTPS| CDN[Vercel edge / CDN<br/>react-comps-zeta.vercel.app]
    CDN -->|static files| B
    CDN -->|"rewrite /api/*<br/>client/vercel.json:3-6"| FN[Vercel serverless function<br/>Express 5 app<br/>react-comps-vbwe.vercel.app]
    B -->|Google popup| FB[Firebase Auth]
    B -->|checkout.js| RZC[Razorpay Checkout]
    FN --> DB[(MongoDB Atlas<br/>users, components, payments)]
    FN --> AI[OpenRouter<br/>deepseek/deepseek-chat]
    FN --> RZ[Razorpay Orders API]
    FN -->|fetch public certs| G[Google x509 certs]
```

| Layer | Tech | Key files |
|---|---|---|
| UI | React 19, Vite, Tailwind, `react-live` previews | `client/src/App.jsx`, `client/src/pages/*.jsx`, `client/src/components/LiveComponentPreview.jsx` |
| Client state | Redux Toolkit, one `user` slice | `client/src/redux/userSlice.js:4-23` |
| Auth (client) | Firebase Google popup, which yields an ID token | `client/src/components/Auth.jsx:32-46`, `client/src/utils/firebase.js` |
| Hosting (client) | Vercel static hosting and rewrites | `client/vercel.json:1-12` |
| API | Express 5, deployed as one serverless function | `server/index.js`, `server/vercel.json:3-4` |
| Auth (server) | Verify Firebase ID token, then issue our own JWT in an httpOnly cookie | `server/configs/verifyFirebaseToken.js`, `server/controllers/auth.controller.js:7-45`, `server/middlewares/isAuth.js` |
| Data | Mongoose models: User, Component, Payment | `server/models/*.js` |
| AI | OpenRouter chat completions in JSON mode | `server/utils/openRouter.js:9-25` |
| Payments | Razorpay orders, HMAC signature check | `server/controllers/payment.controller.js` |

### API surface

| Method and path | Guards | Handler |
|---|---|---|
| `POST /api/auth/googlesignup` | none (expects a Firebase `idToken`) | `auth.controller.js:7` |
| `GET /api/auth/logout` | none | `auth.controller.js:47` |
| `GET /api/user/currentuser` | `isAuth` | `user.controller.js:4` |
| `GET /api/user/all-users` | `isAuth`, `isAdmin` | `user.controller.js:17` |
| `POST /api/component/generate` | `isAuth`, then a credit check in the controller | `component.controller.js:11` |
| `POST /api/component/save` | `isAuth` | `component.controller.js:157` |
| `POST /api/component/publish` | `isAuth`, then admin and owner checks in the controller | `component.controller.js:214` |
| `GET /api/component/all-components` | `isAuth`, with a role-based filter | `component.controller.js:342` |
| `POST /api/payment/order` | `isAuth` | `payment.controller.js:11` |
| `POST /api/payment/verify` | `isAuth` | `payment.controller.js:46` |

Routes are mounted at `server/index.js:41-44` and defined in `server/routes/*.js`.

### Request lifecycle: "Generate a component"

```
 Browser                Vercel edge (bom1)        Function (iad1)                 External
 ───────                ──────────────────        ───────────────                 ────────
 POST /api/component/generate   (same origin, cookie: token=<JWT>)
   │──────────────────────────►│
   │                 1. matches /api/:path* rewrite
   │                    (client/vercel.json:3-6)
   │                           │──────────────────►│
   │                           │      2. instance warm? reuse it : cold start
   │                           │         (boot Node, import modules, run top level)
   │                           │      3. cors → express.json → cookieParser (index.js:17-26)
   │                           │      4. connectDB(), reusing the cached connection (index.js:32-39)
   │                           │      5. isAuth: jwt.verify(cookie) → req.userId (isAuth.js:6-18)
   │                           │      6. controller: load user, check ≥50 credits, deduct
   │                           │         (component.controller.js:22-40) ─────────────►  MongoDB
   │                           │      7. askAI(messages) (component.controller.js:118) ──► OpenRouter
   │                           │      8. JSON.parse; refund credits on failure (109-146)
   │                           │◄──────────────────│ 9. 200 {parsed, remainingCredits}
   │◄──────────────────────────│
 10. Redux updates aiCredits (ComponentGenerator.jsx:83-96)
 11. react-live compiles and renders the JSX in the page (LiveComponentPreview.jsx:14-65)
```

Step by step:

1. **Same-origin proxy.** The browser calls `/api/...` on the client's own domain. In production `ServerUrl` is `""` (`client/src/App.jsx:19`). Vercel's rewrite rule forwards the request to the backend project. Because the browser sees a single origin, the `sameSite: "strict"` cookie (`auth.controller.js:31-36`) is sent without any cross-site cookie problems. A catch-all rewrite (`client/vercel.json:7-10`) serves `index.html` for deep links like `/generate`.
2. **Serverless function.** The backend has no long-running server. `server/vercel.json:3-4` wraps `index.js` with `@vercel/node`, and `app.listen()` runs only when `VERCEL` is unset (`server/index.js:47-52`). Vercel runs the exported `app` (`index.js:54`) once per request on a warm or newly created instance. The response headers show it: `x-vercel-id: bom1::iad1::…` means the edge in Mumbai forwarded the request to a function running in US-East (`iad1`).
3. **Middleware chain.** CORS allows only the listed origins (`index.js:14-22`). The DB middleware runs before every API route (`index.js:32-39`), so if the DB is down, every `/api/*` route returns 500.
4. **Auth.** `isAuth` reads the `token` cookie and verifies it with `JWT_SECRET` (`isAuth.js:6-17`). Admin-only routes then run `isAdmin`, which re-reads the role from the database (`isAdmin.js:5-8`).
5. **External calls.** MongoDB Atlas over a pooled TCP/TLS connection, OpenRouter over HTTPS (`openRouter.js:9`), and Razorpay over HTTPS (`payment.controller.js:25`).

### Sign-in and payment flows (short)

- **Sign-in:** Firebase popup, then `getIdToken()` (`Auth.jsx:34-36`), then `POST /googlesignup {idToken}`. The server verifies the RS256 signature against Google's public certs, plus `aud`, `iss` and `exp` (`verifyFirebaseToken.js:18-28`). It then finds or creates the user by the verified email (`auth.controller.js:19-29`) and sets a 7-day JWT cookie (`token.js:4`, `auth.controller.js:31-36`).
- **Payment:** `POST /payment/order {amount: 99}`. The server looks up the credits in its own `PLANS` table (`payment.controller.js:7-17`), creates a Razorpay order in paise (`:20-25`), and stores a `created` Payment row (`:27-33`). The Razorpay popup then calls `handler`, which sends `POST /payment/verify` (`Pricingpage.jsx:70-77`). The server recomputes the HMAC-SHA256 of `order_id|payment_id` (`:52-61`), marks the payment `paid`, and adds credits with `$inc` (`:77-84`).

### Known limitations (details in the other docs)

- **npm publish cannot run on Vercel.** `publishComponent` writes files and runs `execSync("npm publish")` (`component.controller.js:257-318`). The function's filesystem is read-only, so this step fails silently on the deployed site and the component is only marked public (`:321-324`). The root `README.md:124-126` says the same.
- **Two race conditions.** Credit deduction (`component.controller.js:32-39`) and payment verification (`payment.controller.js:72-79`) are both check-then-act sequences that are not atomic. See the OS doc, section 3.
- **Client guards wait on a timer.** Pages wait a fixed 600 ms instead of waiting for the auth check to finish (`ComponentGenerator.jsx:57-62`, `AdminDashboard.jsx:347-352`).
