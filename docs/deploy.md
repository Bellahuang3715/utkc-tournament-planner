# Deploy KenManage

KenManage is two processes: a Next.js frontend and a FastAPI backend, both talking to PostgreSQL. This runbook is for a production host after local setup already works.

## 1. Prepare the host

- Node.js 22+, Yarn, Python 3.12, Pipenv
- PostgreSQL 15
- A Firebase project for organizer login
- HTTPS in front of both the site and the API

Create an empty production database. Do not point production at `bracket_dev` or `bracket_test`.

## 2. Configure the API

Copy [`server/prod.env.example`](../server/prod.env.example) to `server/prod.env` on the API host.

Required production values:

| Variable | Purpose |
| --- | --- |
| `ENVIRONMENT=PRODUCTION` | Turns on production hardening |
| `PG_DSN` | Production Postgres URL |
| `JWT_SECRET` | Long random secret |
| `CORS_ORIGINS` | Exact frontend origin, for example `https://tournaments.example` |
| `BASE_URL` | Public API URL |
| `CAPTCHA_SECRET` | hCaptcha secret; production fails closed if this is missing |
| `METRICS_TOKEN` | Token required to scrape `/metrics` |

Also place Firebase Admin credentials where the API can load them (`server/.env.local` or the host secret store).

In production the API:

- Allows only the configured CORS origins
- Hides `/docs`
- Serves `/metrics` only when `METRICS_TOKEN` matches
- Rate-limits registration and scorekeeper redeem
- Exposes `GET /health` for database connectivity

Install and migrate:

```bash
cd server
pipenv install --deploy
ENVIRONMENT=PRODUCTION pipenv run alembic upgrade head
```

Start the API with the same process manager you use locally (`gunicorn` / `uvicorn`). Confirm:

```bash
curl -fsS https://your-api.example/health
```

## 3. Configure the frontend

In `client/.env.local` or the host environment:

```bash
NEXT_PUBLIC_API_BASE_URL=https://your-api.example
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

Build and start:

```bash
cd client
yarn install --frozen-lockfile --ignore-engines
yarn --ignore-engines build
yarn --ignore-engines start
```

## 4. First tournament checks

1. Register or sign in as the organizer.
2. Create clubs, a tournament, and import a small roster.
3. In Settings, generate a participant code and a scorekeeper code.
4. Publish the participant board and open `/t/{code}` in a private window.
5. Redeem the scorekeeper code at `/scorekeeping` and enter one match.

## 5. After the event

Scorekeeper codes stay valid until you rotate or disable them. After the tournament:

1. Rotate or disable the scorekeeper code in Settings.
2. Unpublish the participant board if it should no longer be public.
3. Archive the tournament.

Rotate the code immediately if it was shared too widely during the day.

## 6. Useful production URLs

| URL | Notes |
| --- | --- |
| `/health` | Database health |
| `/metrics` | Requires the metrics token in production |
| `/docs` | Hidden in production |
| `/scorekeeping` | Scorekeeper redeem page |
| `/t/{code}` | Public participant board |
