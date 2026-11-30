<div align="center">

#  <p align="center">
  <img src="https://res.cloudinary.com/rohitk50798/image/upload/v1793374357/favicon.png" width="38" height="38" alt="Snipe&Bite" style="vertical-align: middle;" />
  <span style="font-size: 32px; font-weight: bold; vertical-align: middle;">Snipe&amp;Bite</span>
</p>

**Snipe the craving. Take a Bite.**

A full-stack restaurant ordering and management platform with live order tracking, a role-based admin panel and secure sign-in.

<br />

![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20+-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white)

</div>

<br />

## Highlights

| | |
|---|---|
| **Customer experience** | Menu, combos and offers, cart, checkout with Cash on Delivery or Razorpay, live order tracking, table reservations, reviews and wishlist. |
| **Admin panel** | Orders, menu, coupons, inventory, purchasing, product costing, expenses, reports, attendance, payroll, team chat and audit logs. |
| **Team hierarchy** | Super Admin, Manager, Admin and Staff. Every permission is enforced on the server. |
| **Security** | Two-factor authentication, session management, rate limiting and social sign-in with Google, GitHub, Facebook and LinkedIn. |

<br />

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Redux Toolkit, React Router, Tailwind CSS, Framer Motion, Recharts, Vite |
| Backend | Node.js, Express, MongoDB with Mongoose, Socket.IO |
| Services | Cloudinary (images), Razorpay (payments), Nodemailer (email) |

<br />

## Getting Started

**Requirements:** Node.js 20 or newer and a MongoDB database.

**1. Backend**

```bash
cd server
cp .env.example .env        # fill in MONGO_URI, JWT_SECRET (32+ characters) and TWO_FACTOR_ENCRYPTION_KEY
npm install
npm run seed:super-admin    # creates the first Super Admin, then remove SUPER_ADMIN_PASSWORD from .env
npm run dev
```

**2. Frontend** (in a second terminal)

```bash
cd client
cp .env.example .env        # set VITE_API_URL if the API is not on http://localhost:5000/api
npm install
npm run dev
```

Cloudinary, email, Razorpay and social sign-in are optional. Each feature switches on when its keys are set in `server/.env`.

<br />

## Sessions

Every sign-in lasts **9 hours**.

- **Without Remember Me**: the login is temporary. Other open Snipe&Bite tabs can share it, and closing the last tab ends it.
- **With Remember Me**: the login survives closing the tab or browser until the 9 hours are over.
- When the 9 hours end, the person is sent to the home page and can sign in again.

<br />

## Tests

```bash
cd server
npm test
```

<br />

## Deployment

- **Client:** a static Vite build. `client/vercel.json` rewrites every path to `index.html`.
- **Server:** a plain Node service.
- Set `CLIENT_URL` to the deployed client URL and `BACKEND_URL` to the public API URL.
- Set `NODE_ENV=production` on the server.

<br />

<div align="center">

Built by **Rohit**

</div>