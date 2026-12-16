# Expense Tracker

A small expense tracker made of a mobile client and a REST API.

```
client/   Expo + React Native mobile app (TypeScript)
server/   Node.js + Express REST API (Postgres, deployable to Vercel)
```

Both projects use Node.js 22 (pinned in each `.nvmrc`) and the same category
ids: `food`, `transport`, `shopping`, `bills`, `pharmacy`, `holiday`, `charity`, `other`.

## Client

An Expo SDK 58 app with a single screen and two tabs: **This Month** lists
expenses grouped by day in bordered cards with a daily subtotal, and **Analytics**
breaks a chosen month's spending down by category in percentages and money. It
lets you add expenses (name, amount, category), edit either field on an existing
expense by tapping its row, change when an expense happened, and delete them.
Expenses are stored in the API, so they survive reloads.

```bash
cd client
npm install
npm start             # Expo dev server: scan the QR code with Expo Go
make install          # or build and install a debug APK on a USB-connected Android device
```

See [client/README.md](client/README.md) for device builds, troubleshooting, and
the project structure.

## Server

An Express 5 API with full CRUD on `/expenses`, backed by Postgres (for example
Neon). Every expense route needs an API key, sent as `x-api-key` or
`Authorization: Bearer <key>`. The API runs as a single Vercel Function.

```bash
cd server
npm install
cp .env.example .env  # set DATABASE_URL and API_KEY
npm run db:migrate
npm run dev           # http://localhost:3000
npm test
```

See [server/README.md](server/README.md) for the endpoint reference, error
format, Vercel deployment, and how to connect the client.
