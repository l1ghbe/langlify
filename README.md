![Langlify. Learn a language one ending at a time. Polish first, explained for Russian and English speakers.](docs/images/banner.png)

[![CI](../../actions/workflows/ci.yaml/badge.svg)](../../actions/workflows/ci.yaml)

**Langlify is a web app for learning a language through its grammar, words and real phrases.**
Polish, German and Spanish go from zero to B1. Each rule starts from one simple idea, every mistake is explained,
and what you got wrong comes back until it sticks.

Explanations are written separately for Russian and English speakers, not translated: a Russian
speaker already knows what a case is, an English speaker does not.

## How it feels

Choose an ending and it flies into the word. Then you see why it is right.

<p align="center">
  <img src="docs/images/ending.gif" width="560" alt="The phrase “Poproszę kaw…” with three endings to choose from. The ending “ę” is chosen, flies into the word and an explanation appears." />
</p>

## What is inside

| | |
| --- | --- |
| **Roadmap** | Levels A0, A1, A2 and B1. Say where you are and see what to learn next. Nothing is locked. |
| **Language keys** | Three pairs, a guess, and a pattern that opens dozens of words: `ręka – рука`, `stacja – station`. |
| **Cases** | All seven Polish cases: when you need each one, the endings, and where it is easy to slip. |
| **One word, seven cases** | Press a case and watch only the ending change. |
| **Verbs** | Present, past and future, aspect, requests and “I would like”. |
| **Numbers** | How many, what time, which floor and which year: `w dwa tysiące dwudziestym szóstym roku`. |
| **Words** | Greetings, jobs, shopping, the town, weather, holidays and more. A theme grows with your level. |
| **Stories** | Three short stories for beginners. You answer in them: press an ending or type a word. |
| **B1 exam** | Dates, parts and what to know for the state certificate, with practice in reading, listening, writing and speaking, and a timed mock exam. |
| **Today** | Mistakes from every topic in one place: they return after 1, 7 and 30 days. |

So far there are 1000 exercises, 35 rule pages, 564 words with examples, and 15 exam practice tasks.

![The home screen: what to do today and the roadmap by level](docs/images/home.png)

![Three screens on a phone: the past tense, shades of colour and the B1 exam](docs/images/phones.png)

## Run it

You need Docker.

```sh
docker compose up --build
```

Open <http://localhost:8000>. Create an account: any email will do, because no letters are sent. The first account takes the progress made before accounts. Only your own computer can open the app.
Your progress stays after a restart.

| To | Run |
| --- | --- |
| See a mistake come back without waiting for a day | `DEV_CLOCK_OFFSET_DAYS=1 docker compose up` |
| Delete all progress | `docker compose down --volumes` |

## How it is built

| Part | Tools |
| --- | --- |
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL |
| Frontend | React, TypeScript, TanStack Query |
| Delivery | Docker, GitHub Actions, CodeQL, Dependabot, GHCR |

**A language is a folder of content, not a copy of the code.** It describes its own sections,
topics and levels, and is validated when it is loaded. A test adds an invented second language to
make sure that the code does not depend on Polish.

```text
backend/app/domain/     rules: checking answers, scheduling reviews
backend/app/services/   use cases
backend/app/api/        HTTP
backend/app/db/         tables
content/pl/             rules, words, exercises and exam practice
tools/                  records the texts that are read aloud, downloads the recordings
frontend/src/           interface
docs/python/            notes about the backend (in Russian)
docs/ci-cd.md           the pipeline, step by step (in Russian)
```

<details>
<summary><b>Work on it without rebuilding the image</b></summary>

The database port is not published by default. Create `compose.override.yaml`:

```yaml
services:
  db:
    ports: ["127.0.0.1:5432:5432"]
```

Then run `docker compose up db`.

Backend, from `backend/`:

```sh
uv sync
uv run python ../tools/audio.py fetch   # the recorded speech
uv run alembic upgrade head && uv run python -m app.content
uv run uvicorn app.main:app --reload
docker compose exec db createdb -U app app_test   # once, for the tests
uv run pytest
```

Frontend, from `frontend/`: `npm ci`, then `npm run dev`.

The browser test, from `e2e/`, needs Chrome and an app with an empty database on another port:

```sh
npm ci
APP_PORT=8003 docker compose -p langlify-e2e up --build -d
APP_URL=http://localhost:8003 npm run test:day-1
APP_PORT=8003 DEV_CLOCK_OFFSET_DAYS=1 docker compose -p langlify-e2e up -d
APP_URL=http://localhost:8003 npm run test:day-2
```

</details>

## How the Polish is checked

Every ending is looked up in the [Morfeusz](http://morfeusz.sgjp.pl/) dictionary, including the
wrong ones, to make sure that they really are wrong. Rules are compared with grammar references.

**No fluent speaker has reviewed the content yet.** Each exercise is marked
`human_reviewed: false` until someone does. The exam practice is our own, not taken from official
tests.

## What is next

- Next: native speakers read the texts, more practice in every topic, and a public version in the cloud.
- No new language starts until one is complete.

The full plan is in [SPEC.md](SPEC.md).

## License

No license has been granted. The code is public to read; all rights are reserved.
