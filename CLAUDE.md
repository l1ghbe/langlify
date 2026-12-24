# Langlify: notes for Claude Code

Language learning web app. Polish first, explained in Russian or English. Read `SPEC.md` before
starting a step: it is the source of truth for scope, rules, data model and order of work.

## State

- Step 1 of section 11 is done: containers, CI, database, two languages, five accusative exercises
  working from the screen to the database.
- Step 2 is in progress. A grammar topic is a rule page and ten exercises (SPEC, "Rule pages"), a
  word topic is a word list and ten exercises (SPEC, "Word topics"). Done: the home screen with
  sections; all seven cases, the accusative is the model; four word topics: drinks, food,
  colours, family.
  Tabs, levels, topic parts and the roadmap are done too.
  The exam tab has its dates, parts and the list of what to know.
  Four parts can be practised (`exams/practice/`): reading, listening, writing, speaking.
  The mock test is in `exams/tests/`; its texts must not repeat the ones for practice.
  `comparisons/cases.json` shows one word in all cases.
  Keys to the language are in `keys/`, one file for each language that the user may know; a file is
  written in that language only, so nothing is translated.
  Three A1 stories are in `stories/`, one file for each.
  Next: SPEC, "Order of work".
- The exam rules change on 1 January 2027. `content/pl/exams/b1.json` keeps the day of the last check:
  compare it with the new regulation when it is published.
- A topic has parts, one for each level; the code of a part is the `skill` of its files. All planned
  parts are already in `content/<language>/course.json`, in a section and in a level. To write one, add
  `exercises/<topic>.json` and `rules/`, `words/` or `letters/<topic>.json`, and "soon" goes away by itself.

## Commands

```sh
docker compose up --build                 # http://localhost:8000
DEV_CLOCK_OFFSET_DAYS=1 docker compose up # the app thinks it is tomorrow
```

From `backend/` (needs PostgreSQL on localhost:5432 with databases `app` and `app_test`, see README):

```sh
uv sync
uv run ruff format --check . && uv run ruff check . && uv run mypy && uv run pytest
uv run --group content python -m scripts.check_forms
```

From `frontend/`: `npm ci`, then `npm run lint && npm test && npm run build`.

## Rules of the code

- `domain/` is pure: no FastAPI, no SQLAlchemy, no reading of the clock. Time is a parameter.
- `api/` holds no business rules. `services/` holds use cases.
- An attempt and its review card are saved in one transaction.
- The solution is never sent to the browser before an answer. The only exception is `say` of a `sound`
  exercise: there the word is heard first (SPEC, "The first steps").
- The code knows nothing about a particular language: sections, topics and rules come from
  `content/<language>/` (SPEC, "Many languages, one app"). No `if language == "pl"` in screens or
  services.
- The product name lives only in `backend/app/config.py` (and in the titles of README, SPEC and
  this file). Folders, tables and containers keep neutral names, because the name may change.
- Schema changes go through Alembic migrations.
- Keep it light: two containers, 256 MB each. Do not add Redis, queues or local models.
- No paid or external service in the MVP. AI and cloud come later. Speech is recorded once into files with a
  free program; the running app contains no voice model.

## Rules of the content

- Explain one idea per exercise, in plain words. No grammar terms in the first sentence.
- Russian and English reasons are written separately, not translated from each other.
- Every wrong option has its own explanation.
- No native speaker is available. For every exercise: run `check_forms`, check the rule against
  reference pages and list them in `sources`, then re-read each sentence looking for a second
  correct answer. Example of a trap: "Lubię muzyka" is correct Polish ("I like the musician").
- `check_forms` handles nouns, adjectives and verbs. A new case is one line in `CASE_TAGS`. A verb
  exercise needs `form`, for example `past:sg:f:1`; the names are described in `verb_forms`.
- Topics of `pl.numbers` and `pl.sentences` have `tables` on the rule page: any rows, for example the hours. Their
  exercises set `form` when the case matters: `sg:loc:f`. The rest is only checked for existing words.
- A word topic has 10 words to choose, 2 of the kind `reply` (only one option may answer what was said) and
  2 of the kind `listen` (one sentence, without digits).
- Topics of `<language>.sounds` (A0) have a page in `letters/` and exercises of the kind `sound`. The question
  must make sense without the voice.
- Every language needs `about.json`: the flag and short facts, each with a source.
- In rule pages the ending is in brackets: `Piję kaw[ę].` An example of another case sets `case`.
- Every new or changed text that is read aloud needs a recording: run `tools/record_speech.py`, then
  `tools/audio.py pack`, and upload the archive before the pull request (how: at the top of both files).
  Recordings never go to git. `test_speech.py` fails without them.
- `human_reviewed` stays `false` until a fluent speaker has read the item.
- Never copy texts from official exams.

## Rules of the interface

- "Living word" style: very large type, two colours (`#0c4634`, `#ffb0d0`), white, the ending on a
  solid block. No illustrations, mascots, gradients, streaks or lives.
- Phone and desktop are both designed. Check 390x844 and 1280x800 in a browser before finishing.
- Every new screen comes with its motion (SPEC, "Motion"): appearing, hover, answer, loading. Check it
  with reduced motion too. No native `select`: use the one in the style of the app.
- Inline styles and external files are blocked by the security policy; fonts are bundled.
- Every text exists in both files in `frontend/src/locales/`.

## Way of working

- Never push to `main`, and never force push it. All changes go through a pull request.
- One task is one branch and one pull request. Branch names: `feat/...`, `fix/...`, `docs/...`,
  `ci/...`.
- **Only the owner merges.** Claude opens the pull request and stops: no merge, no auto-merge.
- Commits and pull request titles follow Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`,
  `refactor:`, `build:`, `ci:`, `chore:`. The title says what changes, in the imperative:
  `fix: keep progress after a restart`. Fill in every section of the template.
- GitHub Actions are pinned to a commit SHA, and every job lists its own permissions.
  The pipeline is explained in `docs/ci-cd.md` (in Russian).
- Small steps, each one ends with a version that runs.
- After each step add a short lesson to `docs/python/`, in Russian: what the code does, comparison
  with React, Angular or TypeScript, why it is done this way, one interview question, one
  15-minute exercise. See `01-first-request.md`.
- The repository is public: no secrets and no personal data in files or commits.
