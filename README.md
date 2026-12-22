# Wordlify

A web app for learning languages, starting with Polish. It explains grammar with one simple idea
at a time and brings your own mistakes back until they stick. Explanations are written separately
for Russian and English speakers, not translated.

> Work in progress. The home screen shows all planned topics. Two of them work: a rule page and
> ten phrases each.
> The full plan is in [SPEC.md](SPEC.md).

## Run it

You need Docker.

```sh
docker compose up --build
```

Open <http://localhost:8000>. Your progress stays after a restart.

To see a mistake come back without waiting for a day:

```sh
DEV_CLOCK_OFFSET_DAYS=1 docker compose up
```

To delete all progress: `docker compose down --volumes`.

## How it is built

| Part | Tools |
| --- | --- |
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL |
| Frontend | React, TypeScript, TanStack Query |

```text
backend/app/domain/     rules: checking answers, scheduling reviews
backend/app/services/   use cases
backend/app/api/        HTTP
backend/app/db/         tables
content/pl/             rules and exercises, validated when they are loaded
frontend/src/           interface
docs/python/            notes about the backend (in Russian)
docs/ci-cd.md           the pipeline, step by step (in Russian)
```

## Work on it

```sh
docker compose up db    # needs a published port, see below
```

The database port is not published by default. For local development, create
`compose.override.yaml`:

```yaml
services:
  db:
    ports: ["127.0.0.1:5432:5432"]
```

Backend, from `backend/`:

```sh
uv sync
uv run alembic upgrade head && uv run python -m app.content
uv run uvicorn app.main:app --reload
docker compose exec db createdb -U app app_test   # once, for the tests
uv run pytest
```

Frontend, from `frontend/`: `npm ci`, then `npm run dev`.

## Polish content

No native speaker has reviewed the exercises yet; each one is marked `human_reviewed: false`.
Every ending is looked up in the [Morfeusz](http://morfeusz.sgjp.pl/) dictionary, including the
wrong ones, to make sure that they really are wrong.

## License

No license has been granted. The code is public to read; all rights are reserved.
