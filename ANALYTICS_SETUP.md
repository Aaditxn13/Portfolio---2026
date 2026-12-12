# Portfolio analytics setup

The portfolio sends first-party, anonymous events to its own server code on
Cloudflare (`cloudflare/worker.js`), which stores them in the
`portfolio-analytics` D1 database. The private dashboard is at `/analytics`.

## Enable the dashboard

1. In Cloudflare, open **Workers & Pages → adityaaa → Settings → Variables and
   secrets**.
2. Add a **Secret** named `ANALYTICS_PASSWORD` with a long private password.
3. Optionally add a secret `ANALYTICS_SECRET` with a different long random value.
4. Publish the site again (Deployments → ⋯ → Retry deployment, or push any
   change to `main`) so the server code receives the values.
5. Visit `https://adityaaa.com/analytics` and sign in.

Never commit the real values. `.env.example` contains placeholders only.

## View it locally

1. Copy `.env.example` to `.dev.vars` and replace both placeholder values.
2. The first time only, create the local database:
   `npx wrangler d1 execute portfolio-analytics --local --file cloudflare/schema.sql`
3. Run `npm run preview:cloudflare` from the project folder.
4. Open the address it prints, followed by `/analytics`.

Use this instead of a basic static file server because the dashboard needs the
server code, the database and the password.

## Install the app

Open `/analytics` in Chrome or Edge and choose **Install** when the button
appears. On iPhone or iPad, open the page in Safari, use **Share**, then choose
**Add to Home Screen**. The app shell can open offline, but live analytics
requires an internet connection and is never stored in the offline cache.

## What is tracked

- Anonymous visitor and session IDs
- Page views and project opens
- Resume preview opens and PDF downloads
- Contact and outbound link clicks
- 30-second engaged sessions and 50% / 90% scroll depth
- Approximate city/country, browser, and device type supplied at request time

Raw IP addresses, names, email addresses, and keystrokes are not stored.
Visitors with Do Not Track enabled are not tracked, and local development visits
are excluded.

## Privacy note

The visitor ID is pseudonymous and stored in the browser. Mention this analytics
use in the portfolio privacy notice, and review consent requirements for the
countries where the site is offered.
