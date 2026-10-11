# React-Comps

React-Comps is a full-stack React UI component platform that combines a modern component library, a component marketplace, and AI-assisted component generation.

## Project Structure

- `client/` — React + Vite frontend
- `sai-ui-comps/` — publishable React component library (kept locally, published to npm)
- `server/` — Node.js/Express backend API

## Features

- Browse and preview reusable UI components
- Copy clean JSX code for components
- Publish components to the library package
- Generate UI components with AI assistance
- Authentication, dashboards, and payment integration

## Quick Start

### 1) Client
```bash
cd client
npm install
npm run dev
```

### 2) Library
```bash
cd sai-ui-comps
npm install
npm run build
```

### 3) Server
```bash
cd server
npm install
npm run dev
```

## Package Name

- NPM package: [`sai-ui-comps`](https://www.npmjs.com/package/sai-ui-comps)

## Using the Component Library

Install it in any React 18+ project (Vite, Next.js, CRA…):

```bash
npm install sai-ui-comps
```

Import the components you need. They use inline styles, so there is no CSS to import:

```jsx
import { Navbar, AnimatedCard, OnePieceCrewGenerator } from "sai-ui-comps";

export default function App() {
  return (
    <div>
      <Navbar
        logo="MyApp"
        links={["Home", "Features", "Pricing"]}
        accent="#6366f1"
        onLinkClick={(link) => console.log(link)}
      />

      <AnimatedCard title="Fast" description="Hover me" accent="#059669" />

      <OnePieceCrewGenerator initialCaptain="Monkey D. Luffy" />
    </div>
  );
}
```

Every prop has a default, so `<AnimatedCard />` alone also renders a complete component.

| Component | Props |
|-----------|-------|
| `Navbar` | `logo`, `links`, `accent`, `bg`, `onLinkClick` |
| `AnimatedCard` | `title`, `description`, `accent`, `bg`, `width`, `height`, `onHover` |
| `OnePieceCrewGenerator` | `initialCaptain`, `bg`, `accent` |

New components are added when an admin publishes them (see [Publishing to npm locally](#publishing-to-npm-locally)). To update: `npm install sai-ui-comps@latest`.

## Local Library Note

The library package in the `sai-ui-comps/` folder is included in this repo as a reference copy of the published source (components, `index.js`, build config). Publishing happens locally (`cd server && npm run sync-lib`), and its build output (`dist/`) and `node_modules/` are ignored by Git.

## Owner

Maintained by sairaghava1318@gmail.com

## Live Demo

- Frontend: https://react-comps-zeta.vercel.app
- Backend API: https://react-comps-vbwe.vercel.app

## Deployment (Vercel)

Both apps are deployed as two separate Vercel projects from this one repo.

| Part | Vercel project | Root Directory | Framework preset |
|------|----------------|----------------|------------------|
| `client/` | `react-comps` | `client` | Vite |
| `server/` | `react-comps-vbwe` | `server` | Express |

### How it fits together

```
Browser ──► react-comps-zeta.vercel.app (static React build)
              │  /api/*  is rewritten by client/vercel.json
              ▼
           react-comps-vbwe.vercel.app (Express as a serverless function)
              │
              ▼
           MongoDB Atlas · Gemini / OpenRouter (AI) · Razorpay (payments)
```

Because the client proxies `/api/*` through its own domain, the browser treats the API as same-origin, so the auth cookie (`sameSite: strict`) works without CORS issues.

### Server changes needed for serverless

- `server/index.js` exports the Express `app` (`export default app`) and only calls `app.listen()` when not running on Vercel (`process.env.VERCEL` unset).
- `server/configs/connectDB.js` caches the MongoDB connection so each function call reuses it instead of reconnecting.
- `server/vercel.json` routes every request to `index.js` using `@vercel/node`.

### Environment variables

Set these in Vercel → Project → Settings → Environment Variables (never commit `.env` files).

**Server (`react-comps-vbwe`)**: `MONGODB_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`

AI generation uses Google Gemini first (`GEMINI_API_KEY`, free tier; models `gemini-flash-lite-latest` then `gemini-flash-latest`, override with `GEMINI_MODELS`) and falls back to OpenRouter (`OPENROUTER_API_KEY`) if Gemini fails.

**Client (`react-comps`)**: `VITE_FIREBASE_APIKEY`, `VITE_RAZORPAY_KEY_ID`

### External services to configure

- **MongoDB Atlas** → Network Access → allow `0.0.0.0/0` (Vercel has no fixed IPs).
- **Firebase** → Authentication → Settings → Authorized domains → add your `*.vercel.app` domain.

### Deploying with the Vercel CLI

```bash
npm i -g vercel        # or use npx vercel
vercel login
vercel whoami          # confirm you are logged in

# Projects have Root Directory set (client / server), so deploy from the REPO ROOT
# and choose the project with env vars (IDs are in Vercel → Project → Settings):
VERCEL_ORG_ID=<team-id> VERCEL_PROJECT_ID=<server-project-id> vercel deploy --prod
VERCEL_ORG_ID=<team-id> VERCEL_PROJECT_ID=<client-project-id> vercel deploy --prod
```

Deploy the server first, then the client.

### Tracking deployments, logs and the database

- **Deployments**: Vercel dashboard → project → *Deployments* (build logs, rollback with "Promote to Production"). CLI: `vercel ls`, `vercel inspect <url>`.
- **Runtime logs** (API errors, `console.log` output): dashboard → project → *Logs*, or `vercel logs <deployment-url>`.
- **Database**: MongoDB Atlas → your cluster → *Browse Collections* (`users`, `components`, `payments`) and *Metrics*. Locally you can use MongoDB Compass with the same `MONGODB_URL`.
- **Payments**: Razorpay dashboard → Transactions (use Test Mode keys for demos).
- **AI usage**: OpenRouter dashboard → Activity.

### Known limitation

The admin "publish to npm" flow runs `npm publish` from the server. Vercel functions have a read-only, short-lived filesystem, so on the deployed site this step is skipped (the component is still marked public, and the API returns `npmPublished: false` so the UI says so honestly). Run publishing from a local server.

Only components with a PascalCase name whose code exports that exact name (`export const Name = ...`) can be published; if the library build fails, the component is rolled back so one bad component can't break future builds.

### Publishing to npm locally

Easiest way: mark components **public** on the website (users can share theirs, admins can click "Publish to npm"), then sync them from your laptop in one release:

```bash
cd server && npm run sync-lib  # publishes every public component that isn't on npm yet
```

`sync-lib` reads the shared MongoDB, adds each pending public component to `sai-ui-comps/src/components/<Name>/`, builds, bumps the version, runs `npm publish` (approve the npm 2FA prompt), and marks them "on npm". Invalid components are skipped. Both this script and the admin button use the same code (`server/utils/libraryPublisher.js`).

Manual way:

```bash
npm login                      # once, as the owner of sai-ui-comps
cd server && npm run dev       # local API (needs MongoDB access)
# Admin → Publish in the UI, or publish the library directly:
cd sai-ui-comps && npm run build && npm version patch && npm publish --access public
```

The npm account uses 2FA, so `npm publish` asks you to approve in the browser (press Enter, then approve). When the app's server runs `npm publish` non-interactively it can't show that prompt, so it reports the publish as skipped; finish it with the command above. For fully automatic publishing, the next step would be a GitHub Actions workflow using npm Trusted Publishing (no tokens or OTP needed).
