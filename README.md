<div align="center">

<img src="https://res.cloudinary.com/rohitk50798/image/upload/v1793374357/favicon.png" width="84" height="84" alt="Snipe&Bite logo" />

# Snipe&Bite

### Snipe the craving. Take a Bite.

A production-deployed, full-stack restaurant ordering and management platform.<br />
Live order tracking, a role-based admin suite, verified payments and layered security.

<br />

[![Live Demo](https://img.shields.io/badge/Live_Demo-snipe--and--bite.vercel.app-ff7a00?style=for-the-badge&logo=vercel&logoColor=white)](https://snipe-and-bite.vercel.app)
[![API Health](https://img.shields.io/badge/API_Health-online-22a06b?style=for-the-badge&logo=render&logoColor=white)](https://snipe-and-bite.onrender.com/api/health)

![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-2-764ABC?style=flat-square&logo=redux&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20+-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?style=flat-square&logo=socketdotio&logoColor=white)
![Razorpay](https://img.shields.io/badge/Razorpay-0C2451?style=flat-square&logo=razorpay&logoColor=white)

<br />

[Overview](#overview) &nbsp;·&nbsp;
[Features](#features) &nbsp;·&nbsp;
[Architecture](#architecture) &nbsp;·&nbsp;
[Engineering Decisions](#engineering-decisions) &nbsp;·&nbsp;
[Build Phases](#build-phases) &nbsp;·&nbsp;
[Problems & Solutions](#problems--solutions) &nbsp;·&nbsp;
[Getting Started](#getting-started) &nbsp;·&nbsp;
[Deployment](#deployment)

</div>

<br />

---

## Overview

Snipe&Bite is a complete restaurant platform, not a demo. Customers browse the menu, order with Cash on Delivery or Razorpay, and watch their order move through each stage in real time. Staff run the whole business from a single admin panel: orders, menu, inventory, purchasing, costing, expenses, reports, attendance and payroll, all gated by a four-level role hierarchy.

It is built as one repository with two independently deployed services: a static React client on **Vercel** and an always-on Node API on **Render**, backed by **MongoDB Atlas**.

<div align="center">

|           53           |       25        |          23           |         70+         |          19K+           |          4          |
| :--------------------: | :-------------: | :-------------------: | :-----------------: | :---------------------: | :-----------------: |
|      **Screens**       | **Data models** | **API route modules** | **Automated tests** | **Lines of JavaScript** |   **Staff roles**   |
| 26 customer · 27 admin |    Mongoose     |   REST + Socket.IO    |     `node:test`     |     client + server     | Super Admin → Staff |

</div>

<br />

## Features

<table>
<tr>
<td width="50%" valign="top">

### Customer experience

- Menu with categories, combos and offers
- Cart and checkout with **Cash on Delivery** or **Razorpay**
- **Live order tracking** that updates without a refresh
- Table reservations
- Reviews and wishlist
- Coupons and a newsletter
- Sign in with **Google, GitHub, Facebook or LinkedIn**
- Optional **two-factor authentication**
- Session management: see and revoke signed-in devices

</td>
<td width="50%" valign="top">

### Admin panel

- Sales dashboard with charts
- Orders, menu, combos, banners and coupons
- Inventory with stock movements and suppliers
- Purchasing and product costing
- Expenses and downloadable reports
- Attendance, leave and **payroll**
- Team chat and notifications
- **Audit logs** of sensitive actions
- Team management with role changes

</td>
</tr>
</table>

### Role hierarchy

| Role        | Rank | Reports to  | Typical power                        |
| ----------- | :--: | ----------- | ------------------------------------ |
| Super Admin |  4   | none        | Everything, including changing roles |
| Manager     |  3   | Super Admin | Menu, inventory, reports             |
| Admin       |  2   | Manager     | Orders, coupons, payments            |
| Staff       |  1   | Admin       | Day-to-day order handling            |
| Customer    |  0   | none        | Own account and orders only          |

> [!NOTE]
> Permissions live in one map and are enforced **on the server**. Hiding a button in the UI is never treated as security.

<br />

## Architecture

```mermaid
flowchart LR
  subgraph V["Vercel"]
    UI["React 19 SPA<br/>Redux Toolkit · Tailwind 4"]
  end
  subgraph R["Render"]
    API["Express 5 REST API<br/>/api/*"]
    WS["Socket.IO<br/>order:update"]
  end
  DB[("MongoDB Atlas<br/>25 Mongoose models")]
  CL["Cloudinary<br/>images"]
  RP["Razorpay<br/>payments"]
  SM["SMTP<br/>Nodemailer"]
  OA["Google · GitHub<br/>Facebook · LinkedIn"]

  UI -- "HTTPS + JWT" --> API
  UI <-- "WebSocket" --> WS
  API --> DB
  WS --> DB
  API --> CL
  API --> SM
  API <-- "checkout · signed webhook" --> RP
  UI -. "OAuth redirect" .-> OA
  OA -. "callback" .-> API
```

### Social sign-in flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant P as Provider
  B->>A: GET /api/auth/oauth/:provider
  A-->>B: Redirect to provider consent
  B->>P: Approve access
  P-->>B: Redirect to /callback with a code
  B->>A: GET /api/auth/oauth/:provider/callback
  A->>P: Exchange code for token, fetch profile
  A->>A: decideAccountAction (login, link, create or reject)
  A-->>B: Session started, redirect to the client
```

### Order lifecycle

```mermaid
flowchart LR
  A([Placed]) --> B([Confirmed]) --> C([Preparing]) --> D([Out for delivery]) --> E([Delivered])
  A -. "every change" .-> S{{"Socket.IO<br/>order:update"}}
  B -.-> S
  C -.-> S
  D -.-> S
  S --> U["Customer screen<br/>updates instantly"]
```

### Project structure

```text
Snipe-And-Bite/
├── client/                      React app (Vite)
│   ├── src/
│   │   ├── pages/               26 customer screens
│   │   │   └── admin/           27 admin screens
│   │   ├── components/          shared UI
│   │   ├── features/            Redux Toolkit slices (auth, cart, ...)
│   │   └── services/            API and socket clients
│   └── vercel.json              SPA rewrites
└── server/                      Express API
    ├── controllers/             25 request handlers
    ├── models/                  25 Mongoose models
    ├── routes/                  23 route modules
    ├── middleware/              auth, permissions, rate limiting, validation
    ├── services/                sessions and other business logic
    ├── socket/                  authenticated Socket.IO server
    ├── utils/                   permissions, OAuth providers, TOTP, Razorpay
    ├── seeds/                   first Super Admin seed
    └── tests/                   node:test suites
```

### Design language

| Token   | Value                                                                                  | Use              |
| ------- | -------------------------------------------------------------------------------------- | ---------------- |
| Ink     | ![#1f1d2b](https://img.shields.io/badge/-%231f1d2b-1f1d2b?style=flat-square) `#1f1d2b` | Page background  |
| Surface | ![#292738](https://img.shields.io/badge/-%23292738-292738?style=flat-square) `#292738` | Cards and panels |
| Brand   | ![#ff7a00](https://img.shields.io/badge/-%23ff7a00-ff7a00?style=flat-square) `#ff7a00` | Primary actions  |
| Accent  | ![#ffa94d](https://img.shields.io/badge/-%23ffa94d-ffa94d?style=flat-square) `#ffa94d` | Highlights       |
| Cream   | ![#fff8ef](https://img.shields.io/badge/-%23fff8ef-fff8ef?style=flat-square) `#fff8ef` | Text on dark     |
| Leaf    | ![#22a06b](https://img.shields.io/badge/-%2322a06b-22a06b?style=flat-square) `#22a06b` | Success states   |

<br />

## Engineering Decisions

The parts that took real design work, with the file to read for each.

| Area                 | Decision                                                                                                                                                                                                                           | Where                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **Sessions**         | The JWT carries a session id (`sid`). Every request and socket checks that the session still exists, so a revoked device is locked out immediately. Sessions last 9 hours, with an optional idle timeout.                          | `server/services/sessionService.js`                          |
| **Remember Me**      | Opt-in. Only then is an HTTP-only cookie set. Without it, the login is temporary and ends when the last app tab closes.                                                                                                            | `server/services/sessionService.js`                          |
| **Social sign-in**   | A provider button appears only when all of its keys are set. A verified email is required. The same email links to the existing account instead of duplicating it. The rules are pure functions, so they are unit tested.          | `server/utils/oauthProviders.js`                             |
| **Access control**   | One `PERMISSIONS` map and an `authorize()` middleware that returns `403` unless the role holds the permission. Roles have ranks and required supervisors.                                                                          | `server/utils/permissions.js`                                |
| **Real time**        | Sockets authenticate with the same JWT and live-session check as REST. The server emits `order:update` to the customer's room, and the tracking page listens.                                                                      | `server/socket/io.js` · `client/src/pages/OrderTracking.jsx` |
| **Payments**         | The Razorpay webhook is mounted with `express.raw()` before `express.json()`, so the signed bytes are preserved. The HMAC-SHA256 signature is checked with a timing-safe comparison. Only a verified event can mark an order paid. | `server/utils/razorpay.js`                                   |
| **Two-factor auth**  | TOTP codes with recovery codes. Secrets are encrypted at rest with a key separate from `JWT_SECRET`.                                                                                                                               | `server/utils/totp.js`                                       |
| **Abuse protection** | Helmet headers, a strict CORS allowlist, request validation, bcrypt hashing, and rate limits (login capped at 20 attempts per 15 minutes in production, 2FA at 10).                                                                | `server/app.js` · `server/middleware/rateLimiter.js`         |
| **Accountability**   | Sensitive actions are written to an audit log: who did what, and when.                                                                                                                                                             | `server/controllers/auditController.js`                      |
| **Data safety**      | `MONGO_DB_NAME` defaults to `SnipeAndBite`, so data never silently lands in MongoDB's `test` database.                                                                                                                             | `server/.env.example`                                        |

<br />

## Build Phases

How the product grew, from empty folder to live URL.

| Phase | Focus                | What shipped                                                                                                  |
| :---: | -------------------- | ------------------------------------------------------------------------------------------------------------- |
| **1** | Foundation           | One repo with a Vite + React client and an Express + Mongoose API. Brand design tokens. Basic authentication. |
| **2** | Customer experience  | Menu and categories, combos, cart, checkout, reservations, reviews and wishlist.                              |
| **3** | Orders and payments  | Order lifecycle, Cash on Delivery and Razorpay, signed webhooks, transactional emails.                        |
| **4** | Real time            | Socket.IO order tracking, notifications and team chat.                                                        |
| **5** | Admin and operations | Dashboard, inventory, purchasing, product costing, expenses, reports, attendance and payroll.                 |
| **6** | Security and access  | Four-level RBAC, two-factor auth, revocable sessions, social sign-in, rate limiting and audit logs.           |
| **7** | Quality and launch   | Automated test suite, deployment to Vercel, Render and Atlas, OAuth provider setup and production debugging.  |

> [!IMPORTANT]
> Phase 7 taught more than the first six combined. Everything worked on `localhost`. Going live exposed a different class of problems, and they are all written up below.

<br />

## Problems & Solutions

Real problems from building and shipping this project, each with its root cause and fix.

### Hit and fixed while going live

<details>
<summary><b>Google login: "Access blocked, Error 400: invalid_request"</b></summary>

<br />

|                      |                                                                                                                                                                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Symptom**          | Google refused the sign-in with `invalid_request`, even though the redirect URI saved in Google Cloud Console looked correct.                                                                                                |
| **Root cause**       | The `redirect_uri` the server actually sent was `hhttps://...`. A single extra `h` had crept into the `BACKEND_URL` environment variable on the host. The URL in Google's console was right; the one in the request was not. |
| **How it was found** | The "error details" link on Google's error page prints the exact `redirect_uri` that was sent. Reading it character by character exposed the typo.                                                                           |
| **Fix**              | Corrected `BACKEND_URL` to `https://<api-host>` and redeployed.                                                                                                                                                              |
| **Lesson**           | Environment variables are code. Compare the _sent_ value with the _registered_ value, not the value you remember typing.                                                                                                     |

</details>

<details>
<summary><b>GitHub login: "The redirect_uri is not associated with this application"</b></summary>

<br />

|                |                                                                                                                                                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Symptom**    | GitHub rejected the authorization request before showing the consent screen.                                                                                                                                     |
| **Root cause** | The callback URL registered in the GitHub OAuth App must match the one the API sends. The two did not match.                                                                                                     |
| **Fix**        | Set the OAuth App's callback to `https://<api-host>/api/auth/oauth/github/callback` and kept the homepage URL as a clean `https://<client-host>` (a doubled `https://https://` had slipped into that field too). |
| **Lesson**     | Keep one table of provider callback URLs and treat it as part of the deployment checklist.                                                                                                                       |

</details>

<details>
<summary><b>Facebook login: "The domain of this URL isn't included in the app's domains"</b></summary>

<br />

|                |                                                                                                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Symptom**    | Facebook blocked the login dialog with a domain error.                                                                                                                               |
| **Root cause** | Facebook validates two things independently: the app's **App Domains** list and the **Valid OAuth Redirect URIs** list. Neither contained the API host.                              |
| **Fix**        | Added the API host (no protocol, no slash) under App domains in Basic settings, added the full callback URL under Valid OAuth Redirect URIs, and enabled Client and Web OAuth Login. |
| **Lesson**     | New Facebook apps start in Development mode, where only listed testers can sign in. Plan the move to Live mode before announcing the app.                                            |

</details>

<details>
<summary><b>"We could not complete sign-in with that provider"</b></summary>

<br />

|                     |                                                                                                                                                                                                                                                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Symptom**         | A deliberately vague error appeared after the provider redirected back.                                                                                                                                                                                  |
| **Root cause**      | This message means the server-side step failed: exchanging the authorization code for a token, or fetching the profile. By design, the user sees a safe generic message while the real reason is logged on the server as `OAuth <provider> failed: ...`. |
| **How to diagnose** | Read the API logs, not the browser. A stale or mistyped client secret is the usual cause, and regenerating the secret and pasting it into the host's environment fixes it.                                                                               |
| **Lesson**          | Never leak provider error details to the browser, and always log them where you can read them.                                                                                                                                                           |

</details>

<details>
<summary><b>Confusing <code>BACKEND_URL</code> and <code>VITE_API_URL</code></b></summary>

<br />

|                |                                                                                                                                                                                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Symptom**    | Callback URLs and API calls pointed at the wrong paths.                                                                                                                                                                                                                                                       |
| **Root cause** | The two variables look alike but follow opposite rules. `VITE_API_URL` is the base the client calls, so it **ends with `/api`**. `BACKEND_URL` is the API's public origin, and the server appends `/api/auth/oauth/...` itself, so it must **not** end with `/api`. Adding it anyway produces `/api/api/...`. |
| **Fix**        | `VITE_API_URL=https://<api-host>/api` and `BACKEND_URL=https://<api-host>`. Also remember that `VITE_*` values are baked in at build time, so changing one needs a redeploy.                                                                                                                                  |
| **Lesson**     | Document both variables side by side in `.env.example`, with an example of each.                                                                                                                                                                                                                              |

</details>

<details>
<summary><b>A red <code>401</code> on <code>/api/auth/me</code> in the browser console</b></summary>

<br />

|                |                                                                                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Symptom**    | Every logged-out visitor sees a failed request in DevTools.                                                                                                           |
| **Root cause** | On startup the client asks the API who is signed in. For a visitor with no session the correct answer is `401`. The browser prints it in red, but the app handles it. |
| **Fix**        | None needed. It only matters if it still happens _after_ signing in, which would point at `NODE_ENV`, cookie flags or CORS.                                           |
| **Lesson**     | Learn to tell expected noise from real failures before chasing ghosts.                                                                                                |

</details>

### Engineering problems solved in the code

<details>
<summary><b>Stateless JWTs cannot be revoked</b></summary>

<br />

A signed token stays valid until it expires, which is a poor fit for "sign out my lost phone". Each login now creates a `Session` document, the JWT carries its id, and every request and socket connection verifies the session is still alive. Revoking a device deletes the session and the token stops working at once. Sessions expire after 9 hours, with an optional inactivity timeout.

</details>

<details>
<summary><b>Cookies between two different domains</b></summary>

<br />

The client (Vercel) and the API (Render) live on different sites, so a default cookie is silently dropped. In production the cookie is `HttpOnly; Secure; SameSite=None`, while development keeps `SameSite=Lax`. Because a Remember Me cookie is the only cookie, the session token otherwise travels in an `Authorization` header, which keeps the app working even where third-party cookies are blocked.

</details>

<details>
<summary><b>Razorpay signatures need the exact raw bytes</b></summary>

<br />

Parsing the JSON body first changes the bytes, and the signature check then always fails. The webhook route is registered with `express.raw()` _before_ `express.json()`, the HMAC-SHA256 is recomputed over the raw buffer, and it is compared with a timing-safe function. Invalid signatures get a `400`, so only genuine Razorpay events can mark an order as paid.

</details>

<details>
<summary><b>Sockets are an unauthenticated back door by default</b></summary>

<br />

A WebSocket connection skips the REST middleware entirely. The Socket.IO server runs its own handshake check with the same rules as REST: valid JWT, live session and an active, unblocked user. Events are emitted to a per-user room, so one customer can never receive another customer's order updates.

</details>

<details>
<summary><b>Social login can duplicate or hijack accounts</b></summary>

<br />

Trusting an unverified email from a provider lets someone claim another person's account. The decision logic is a pure function, `decideAccountAction`, that logs in a known provider identity, rejects a missing or unverified email, links to an existing account with the same email, and otherwise creates a customer. Being pure, every branch is covered by unit tests.

</details>

<details>
<summary><b>Admin power needs more than "is admin"</b></summary>

<br />

A single `isAdmin` flag cannot express "managers can edit the menu but not change roles". Permissions are named capabilities (`orders.update`, `menu.manage`, `team.changeRole`, ...) mapped to the roles that hold them. Routes declare what they need with `authorize("...")`, and roles also carry ranks and required supervisors so nobody can manage someone above them.

</details>

<details>
<summary><b>Secrets must never live in the repository</b></summary>

<br />

All configuration is environment-driven and `.env` is git-ignored. The first Super Admin is created by a one-off seed script, after which the seed password is removed from the environment. Two-factor secrets are encrypted at rest with a dedicated key, so a leaked database dump alone cannot be used to clone authenticator codes.

</details>

### Operational notes

| Topic                    | Note                                                                                                                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cold starts**          | Free-tier hosts put idle services to sleep, so the first request can be slow. A lightweight `GET /api/health` endpoint exists so an uptime monitor can keep the service warm. |
| **CORS**                 | `CLIENT_URL` is a comma-separated allowlist matched exactly. A trailing slash or a wrong protocol means a CORS error.                                                         |
| **Atlas network access** | Hosts without a static IP need Atlas to allow `0.0.0.0/0`. Protect the database with a strong user password and consider tightening later.                                    |
| **Provider modes**       | Google consent screens in "Testing" and Facebook apps in "Development" only admit listed test users.                                                                          |

<br />

## Getting Started

**Requirements:** Node.js 20 or newer and a MongoDB database (local or Atlas).

```bash
git clone https://github.com/Rohit-Kumar000/Snipe-And-Bite.git
cd Snipe-And-Bite
```

**1. Backend**

```bash
cd server
cp .env.example .env        # set MONGO_URI, JWT_SECRET (32+ chars) and TWO_FACTOR_ENCRYPTION_KEY
npm install
npm run seed:super-admin    # creates the first Super Admin, then remove SUPER_ADMIN_PASSWORD from .env
npm run dev                 # http://localhost:5000
```

**2. Frontend** (second terminal)

```bash
cd client
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev                 # http://localhost:5173
```

> [!TIP]
> Generate strong secrets with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Use a different value for `JWT_SECRET` and `TWO_FACTOR_ENCRYPTION_KEY`.

Cloudinary, email, Razorpay and social sign-in are optional. Each feature switches on when its keys are present in `server/.env`.

### Environment variables

<details>
<summary><b>Server (<code>server/.env</code>)</b></summary>

<br />

| Variable                                                                  | Required | Purpose                                                         |
| ------------------------------------------------------------------------- | :------: | --------------------------------------------------------------- |
| `PORT`, `NODE_ENV`                                                        |          | Port, and `production` on deploy                                |
| `MONGO_URI`, `MONGO_DB_NAME`                                              |   yes    | Database connection and name (defaults to `SnipeAndBite`)       |
| `JWT_SECRET`                                                              |   yes    | Token signing key, 32+ characters                               |
| `TWO_FACTOR_ENCRYPTION_KEY`                                               |   yes    | Encrypts 2FA secrets at rest                                    |
| `CLIENT_URL`                                                              |   yes    | Allowed frontend origin(s), comma separated, no trailing slash  |
| `BACKEND_URL`                                                             |   yes    | Public API origin, **no** `/api`, used to build OAuth callbacks |
| `SESSION_IDLE_MINUTES`                                                    |          | Optional inactivity timeout (0 or empty disables)               |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`    |          | Image uploads                                                   |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM_NAME` |          | Order and password-reset emails                                 |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`       |          | Online payments (without them, only COD is offered)             |
| `GOOGLE_*`, `GITHUB_*`, `FACEBOOK_*`, `LINKEDIN_*`                        |          | Social sign-in, each needs both its ID and secret               |
| `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`           |   once   | Used only by the seed script                                    |
| `CONTACT_NOTIFY_EMAIL`                                                    |          | Contact form messages are also emailed here                     |

</details>

<details>
<summary><b>Client (<code>client/.env</code>)</b></summary>

<br />

| Variable       | Purpose                                                                      |
| -------------- | ---------------------------------------------------------------------------- |
| `VITE_API_URL` | Base URL of the API **including** `/api`, e.g. `https://api.example.com/api` |

</details>

### Scripts

| Where    | Command                    | Does                          |
| -------- | -------------------------- | ----------------------------- |
| `server` | `npm run dev`              | API with auto-reload          |
| `server` | `npm start`                | API for production            |
| `server` | `npm test`                 | Runs the test suite           |
| `server` | `npm run seed:super-admin` | Creates the first Super Admin |
| `client` | `npm run dev`              | Vite dev server               |
| `client` | `npm run build`            | Production build              |
| `client` | `npm run lint`             | ESLint                        |

<br />

## API Overview

All routes are mounted under `/api` behind a global rate limiter.

| Prefix                                                    | Domain                                      |
| --------------------------------------------------------- | ------------------------------------------- |
| `/auth`                                                   | Sign in and up, OAuth, sessions, two-factor |
| `/users` · `/team`                                        | Accounts, team members and roles            |
| `/menu` · `/categories` · `/combos` · `/banners`          | Catalog and storefront content              |
| `/orders` · `/payment` · `/coupons`                       | Ordering, Razorpay, discounts               |
| `/reservations` · `/reviews` · `/newsletter` · `/contact` | Customer engagement                         |
| `/inventory` · `/expenses` · `/hr` · `/reports`           | Operations, finance and HR                  |
| `/dashboard` · `/settings` · `/audit-logs`                | Analytics, configuration, accountability    |
| `/notifications` · `/chat`                                | Notifications and team chat                 |
| `/health`                                                 | Liveness check for uptime monitors          |

<br />

## Testing

```bash
cd server
npm test
```

The suite uses Node's built-in `node:test` runner and covers authentication, permissions, security behaviour and business rules across 70+ tests, with no extra test framework to install.

<br />

## Deployment

Three managed services, wired in this order.

```mermaid
flowchart LR
  G["GitHub<br/>one repo"] -->|"root: client/"| V["Vercel<br/>static Vite build"]
  G -->|"root: server/"| R["Render<br/>Node web service"]
  R --> M[("MongoDB Atlas")]
  V -. "VITE_API_URL" .-> R
  R -. "CLIENT_URL" .-> V
```

**1. MongoDB Atlas.** Create a free cluster and a database user, allow network access, and copy the connection string.

**2. Render (API).**

| Setting        | Value                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| Root directory | `server`                                                                                                          |
| Build command  | `npm install`                                                                                                     |
| Start command  | `npm start`                                                                                                       |
| Environment    | `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `TWO_FACTOR_ENCRYPTION_KEY`, then the rest from the table above |

**3. Vercel (client).**

| Setting        | Value                                 |
| -------------- | ------------------------------------- |
| Root directory | `client`                              |
| Framework      | Vite                                  |
| Environment    | `VITE_API_URL=https://<api-host>/api` |

**4. Connect them.** Set `CLIENT_URL` to the Vercel URL and `BACKEND_URL` to the Render URL on the API, then register the callbacks below with each provider.

| Provider         | Callback URL to register                              |
| ---------------- | ----------------------------------------------------- |
| Google           | `https://<api-host>/api/auth/oauth/google/callback`   |
| GitHub           | `https://<api-host>/api/auth/oauth/github/callback`   |
| Facebook         | `https://<api-host>/api/auth/oauth/facebook/callback` |
| LinkedIn         | `https://<api-host>/api/auth/oauth/linkedin/callback` |
| Razorpay webhook | `https://<api-host>/api/payment/webhook`              |

After this, every `git push` redeploys both services automatically.

### Go-live checklist

- [ ] `NODE_ENV=production` on the API
- [ ] `CLIENT_URL` matches the deployed client exactly, with no trailing slash
- [ ] `BACKEND_URL` is the API origin without `/api`
- [ ] `VITE_API_URL` ends with `/api`, and the client was redeployed after setting it
- [ ] Provider callback URLs match, character for character
- [ ] `SUPER_ADMIN_PASSWORD` removed after seeding
- [ ] `GET /api/health` returns `ok`

<br />

## Ideas for Next

- Continuous integration to run the test suite on every pull request
- End-to-end tests for the checkout and tracking flow
- Response caching for the public menu endpoints
- Progressive Web App install support for faster repeat orders

<br />

---

<div align="center">

### Built by **Rohit**

Designed, developed, tested and deployed end to end.

[![GitHub](https://img.shields.io/badge/GitHub-Rohit--Kumar000-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Rohit-Kumar000)

If this project helped or inspired you, a star on the repository is much appreciated.

<sub>Released under the ISC license, as declared in `package.json`.</sub>

</div>
