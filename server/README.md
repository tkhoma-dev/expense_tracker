# Expense Tracker API

Node.js + Express REST API for the Expense Tracker app, designed to run as a
single Vercel Function with a Neon (Postgres) database.

- `POST /expenses` — create
- `PATCH /expenses/:id` — update some fields
- `PUT /expenses/:id` — replace all fields
- `DELETE /expenses/:id` — delete
- plus `GET /expenses` and `GET /expenses/:id` for reading

Every expense endpoint requires an API key. Responses are JSON and marked
`Cache-Control: no-store`.

## Expense shape

```json
{
  "id": "f7dfbb77-13f8-4b3c-8fd4-8640dee62a60",
  "title": "Groceries",
  "amount": 42.57,
  "category": "food",
  "occurredAt": "2026-12-14T07:51:51.849Z",
  "createdAt": "2026-12-14T07:51:51.849Z",
  "updatedAt": "2026-12-14T07:51:51.849Z"
}
```

`amount` is a JSON number with at most two decimals (stored as `numeric(12,2)`).
`category` is one of `food`, `transport`, `shopping`, `bills`, `pharmacy`, `holiday`, `charity`, `other` — the same
ids the Expo client uses in `client/src/expenses.ts`.

`occurredAt` is when the expense happened and is editable; it defaults to the
creation moment. `createdAt` and `updatedAt` are server-managed and read-only.
Timestamps accept anything `new Date()` parses and are stored as UTC.

## Endpoints

| Method   | Path                              | Description                                   |
| -------- | --------------------------------- | --------------------------------------------- |
| `GET`    | `/`                               | Discovery document (no key required)          |
| `GET`    | `/health`                         | Liveness + database check (no key required)   |
| `GET`    | `/expenses`                       | List, newest first                            |
| `POST`   | `/expenses`                       | Create an expense                             |
| `GET`    | `/expenses/:id`                   | Read one expense                              |
| `PATCH`  | `/expenses/:id`                   | Update any subset of fields                   |
| `PUT`    | `/expenses/:id`                   | Replace an expense (all fields required)      |
| `DELETE` | `/expenses/:id`                   | Delete an expense (`204 No Content`)          |

`GET /expenses` accepts `category`, `limit` (1–500, default 100) and `offset`
(default 0).

Authentication: send the key in `x-api-key` **or** `Authorization: Bearer <key>`.
Without a valid key the API answers `401`, and in production it answers `503` if
`API_KEY` is not configured at all.

### Create

```bash
curl -X POST https://your-app.vercel.app/expenses \
  -H "x-api-key: $API_KEY" \
  -H 'content-type: application/json' \
  -d '{"title":"Groceries","amount":42.57,"category":"food"}'
```

`201 Created` with the expense and a `Location` header.

### Update

`PATCH` accepts one or more of `title`, `amount`, `category`, `occurredAt`:

```bash
curl -X PATCH https://your-app.vercel.app/expenses/$ID \
  -H "x-api-key: $API_KEY" \
  -H 'content-type: application/json' \
  -d '{"amount":40,"category":"bills"}'
```

To backdate an expense, send `occurredAt` as an ISO 8601 timestamp:

```bash
curl -X PATCH https://your-app.vercel.app/expenses/$ID \
  -H "x-api-key: $API_KEY" \
  -H 'content-type: application/json' \
  -d '{"occurredAt":"2026-12-01T19:30:00.000Z"}'
```

`PUT` requires `title`, `amount`, and `category`, and accepts an optional
`occurredAt`.

### Delete

```bash
curl -X DELETE https://your-app.vercel.app/expenses/$ID -H "x-api-key: $API_KEY"
```

`204 No Content` on success, `404` if the expense does not exist.

### Errors

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Expense could not be created.",
    "details": { "amount": "must be greater than 0" }
  }
}
```

| Status | Codes                                                          |
| ------ | -------------------------------------------------------------- |
| `400`  | `VALIDATION_ERROR`, `INVALID_JSON`, `BAD_REQUEST`              |
| `401`  | `UNAUTHORIZED`                                                 |
| `404`  | `NOT_FOUND`                                                    |
| `413`  | `PAYLOAD_TOO_LARGE`                                            |
| `500`  | `DATABASE_ERROR`, `INTERNAL_ERROR`                             |
| `503`  | `DATABASE_UNAVAILABLE`, `SERVICE_UNAVAILABLE`                  |

## Requirements

- Node.js 22 (`.nvmrc`, `engines.node: 22.x`) — matches the Expo client
- A Postgres database, e.g. [Neon](https://neon.tech) (free tier)

## Local setup

```bash
npm install
cp .env.example .env     # then edit DATABASE_URL and API_KEY
npm run db:migrate       # creates the expenses table and indexes
npm run dev              # http://localhost:3000, reloads on change
```

Generate a key with `openssl rand -hex 32`. Without `API_KEY` the API allows
unauthenticated requests in local development only; in production it fails
closed.

Use the **pooled** Neon connection string (the host contains `-pooler`) so
serverless invocations do not exhaust Postgres connections. The API also uses
serverless-friendly pool defaults (`max: 3` by default, override with
`PG_POOL_MAX`, short idle timeout) and creates the table lazily on first use, so
locally `db:migrate` is only needed to verify connectivity. On Vercel it runs on
every deploy (see below).

`/health` returns `200` only when the database is reachable:

```bash
curl -s http://localhost:3000/health
# {"status":"ok","database":"up","timestamp":"..."}
```

## Deploy to Vercel

1. Create a Neon database (Vercel dashboard → Storage → Neon, or neon.tech) in
   the same region as the function for the lowest latency.
2. Import this repository into Vercel and set **Root Directory** to `server`.
3. Add environment variables for Production (and Preview if you want preview
   deployments to work):

   | Variable        | Value                                                    |
   | --------------- | -------------------------------------------------------- |
   | `DATABASE_URL`  | Neon **pooled** connection string (`?sslmode=require`)   |
   | `API_KEY`       | Long random secret, e.g. `openssl rand -hex 32`          |
   | `CORS_ORIGINS`  | Optional. `*` (default) or a comma-separated origin list |

4. Deploy. Vercel detects Express in `src/app.js`, exports the app as a single
   function, and routes every path to it.

   Every deploy migrates the database first: `vercel.json` sets the build
   command to `npm run db:migrate:deploy`, which runs against that
   environment's `DATABASE_URL`. If the migration fails, the build fails and
   the previous deployment stays live. Without `DATABASE_URL`, Production
   builds fail and Preview builds skip the migration with a warning.

   Preview deployments migrate whatever database their `DATABASE_URL` points
   at. Give Preview its own database (for example a Neon branch) if you don't
   want preview builds changing the production schema.

5. Smoke test the deployment:

   ```bash
   curl -s https://your-app.vercel.app/health
   curl -s https://your-app.vercel.app/expenses -H "x-api-key: $API_KEY"
   ```

## Connect the Expo client

The Expo client already talks to this API through `client/src/api.ts`. Create
`client/.env` from `client/.env.example` and set the base URL and key:

```bash
# client/.env
EXPO_PUBLIC_API_URL=http://10.0.2.2:3000   # Android emulator → host
EXPO_PUBLIC_API_KEY=<the same value as API_KEY>
```

Use your computer's LAN IP for a Wi-Fi device, or `http://localhost:3000` after
`adb reverse tcp:3000 tcp:3000` for a USB device. Point both variables at the
deployed HTTPS URL for production. Restart Metro (`npx expo start -c`) after
changing `.env`, because Expo inlines `EXPO_PUBLIC_*` values at bundle time.

The client sends the key in the `x-api-key` header. A key embedded in a shipped
app is readable by anyone with the APK — rotate it and add per-user
authentication before the app is public.

## Tests

```bash
npm test
```

Unit and HTTP tests run against an in-memory repository. Repository tests run
only when a scratch Postgres is provided:

```bash
docker run --rm -d --name expense-pg -p 55432:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=expense_test postgres:18-alpine

TEST_DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:55432/expense_test' npm test
```

The repository suite deletes every row in `expenses`; never point
`TEST_DATABASE_URL` at real data.

## Project layout

```
src/app.js                    Express app factory + Vercel default export
src/config.js                 Environment parsing
src/db.js                     Pool, TLS, and schema bootstrap
src/errors.js                 HttpError, error mapping, 404/error handlers
src/auth.js                   API key middleware (timing-safe compare)
src/expenses/categories.js    Category ids shared with the client
src/expenses/validation.js    Request validation
src/expenses/repository.js    Postgres CRUD
src/expenses/router.js        Routes
scripts/dev.js                Local dev server (npm run dev)
scripts/migrate.js            Schema bootstrap (npm run db:migrate, run on every Vercel deploy)
vercel.json                   Build command: migrate the database before each deploy
test/                         node:test unit, HTTP, and Postgres tests
```

## Notes

- IDs are UUID v4 strings generated by the API; malformed ids return `404`.
- Unknown JSON fields are rejected so typos such as `amout` fail loudly.
- Deleting is permanent — there is no soft delete or undo.
- The schema check constraint and `src/expenses/categories.js` must stay in sync
  when a category is added.
- Dependencies and both lockfiles resolve from the public npm registry.
  `server/.npmrc` (and `client/.npmrc`) pin `registry=https://registry.npmjs.org/`
  so a corporate user-level npmrc cannot reintroduce proxy URLs into the lock.
