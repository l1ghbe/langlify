# Wordlify: MVP specification

Status: draft 3. "Wordlify" is a working name.

## 1. Goal

A language learning web app that a person can really study with. Polish is the first language,
German is planned as the second. The app is built for many languages: a language is a folder of
content, not a copy of the code.

Everything starts from the home screen. It is made of sections, and all of them share one progress
history. For Polish they are:

- **Cases:** all seven, each with a rule and practice.
- **Verbs:** present, past and future tense, verb aspect.
- **Words:** everyday vocabulary by theme: drinks, food, colours, family.
- **Stories:** Polish from zero (A1), told through short interactive stories.
- **Exam B1:** preparation for the state certificate exam in Polish.

The MVP runs on a laptop, costs nothing and needs no external service.

### Not in the MVP

AI features, voice and audio, cloud deployment, payments, ads, a second language, native apps.
Section 10 says how each of them can be added later.

## 2. What the user can do

1. Open the app on a phone-sized or desktop screen, choose Russian or English as the language of
   explanations, and see the home screen: what to repeat today, and all sections.
2. Go back to the home screen from anywhere by pressing the name of the app.
3. Open any topic in any order. Nothing is locked.
4. Practise endings and get a one-sentence reason after every answer.
   Read the rule of the topic before practice, or open it after a mistake.
5. Compare the cases on one screen: one word, seven jobs, the ending changes in place.
6. Learn words by theme, together with the forms they take in a phrase.
7. Come back to their own mistakes from all topics when they are due.
8. Play three A1 stories. Answers are given by tapping or typing.
9. Prepare for B1 (section 3) and see which skills are weak.
10. Restart the containers and find all progress still there.

## 3. Exam B1 track

The adult B1 exam has five parts. Each part must be passed with at least 50% of its points.

| Part | Time | Points | In the MVP |
| --- | --- | --- | --- |
| Grammar | 45 min | 30 | Topic practice and a timed mini test, checked by code |
| Reading | 45 min | 30 | Texts with questions, checked by code |
| Writing | 75 min | 30 | Prompt, timer, word count, checklist and a sample answer; the user assesses it |
| Speaking | up to 15 min | 40 | Task cards and a timer; no recording and no score |
| Listening | 25 min | 30 | Not covered; the app says so and links to the official sample tests |

The app never shows a predicted exam result. It reports only what it measured:
grammar and reading.

### First content set

| Content | Amount |
| --- | --- |
| A1 stories | 3 |
| Case topics | 7: nominative, genitive, dative, accusative, instrumental, locative, vocative |
| Verb topics | 4: present tense, past tense, future tense, verb aspect |
| Word topics | 4: drinks, food, colours, family; about 12 words in each |
| Rule pages | 1 per case or verb topic, 11 in total |
| Word lists | 1 per word topic, 4 in total |
| Exercises | 10 per topic, 150 in total |
| Reading texts | 3 |
| Writing prompts with samples | 3 |
| Speaking cards | 6 |
| Mini test | 1: grammar and reading |

All content is original. Official exam texts are not copied into the repository.

### Rule pages

A rule page answers "when do I need this, and what do I change?" for someone who starts from zero.
Every page has the same parts, in this order:

1. **The idea:** one or two plain sentences and one example, without grammar terms.
2. **When:** the situations that need it, each with an example.
3. **Signal words:** the most frequent verbs and prepositions that require it, each with an example.
   If a preposition also works with another case, the page shows the difference:
   `czekam na mamę`, but `na stole`.
4. **Endings:** a table by gender, singular and plural, with one model word in each row.
   Changes inside the word (`książka → książce`) are shown next to the ending.
5. **Exceptions and traps:** only the frequent ones.

For the past tense and verb aspect, parts 3 and 4 show the words and forms that matter there.
A page does not try to list every word: it gives models and the most frequent words.

The page opens from the topic before practice, and from the feedback after a mistake. Opening it
during practice does not lose the current phrase, and it is not available before the answer, so
that the exercise stays an exercise. Rules follow the same language principle as reasons: written
separately for Russian and English.

### Word topics

A word topic has the same shape as a grammar topic, so that the user learns the app only once: a
page to read, ten exercises, mistakes that come back. Instead of a rule, the page is a word list:

- the word, its translation and one short phrase where it is used;
- what is needed to use it: the gender for a noun, the changed form if it surprises;
- no pictures. In the topic of colours, a plain square shows the colour itself.

Exercises ask for the word inside a phrase, by choosing or by typing, not for a bare translation.
The words are reused in grammar topics: `kawa` learned in drinks is the `kawę` of the accusative.

### Checking the Polish without a native speaker

No fluent reviewer is available yet, so every item, rule pages included, goes through three checks:

1. **Dictionary:** inflected forms used as answers or shown in rule tables are looked up in a
   Polish morphological dictionary (Morfeusz) by a developer script. It is not part of the running
   app.
2. **Sources:** each grammar topic lists the reference pages its rule was checked against.
3. **Second reading:** every sentence is re-read separately from writing it, looking for unnatural
   phrasing and for a second answer that would also be correct.

Each item stores `checks` (which of these it passed) and `human_reviewed`, which stays `false` until
a fluent speaker has read it. A "report a mistake" button saves the item id and a comment locally.

## 4. Architecture

Two containers, so that the app stays light:

| Container | Contents | Memory limit |
| --- | --- | --- |
| `app` | FastAPI, which also serves the built React files | 256 MB |
| `db` | PostgreSQL (Alpine image) | 256 MB |

- `docker compose up` starts everything at `http://localhost:8000`.
- Ports are bound to `127.0.0.1`, because the MVP has no login.
- Settings come from environment variables. `.env.example` is committed, `.env` is not.

### Stack

- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy, Alembic, pytest, Ruff, mypy
- **Frontend:** React, TypeScript, Vite, TanStack Query, Vitest, Playwright
- **CI:** GitHub Actions: linters, types, tests, secret scan

### Repository

```text
backend/
  app/
    api/         HTTP routes, no business rules
    services/    use cases: answer an exercise, build today's session
    domain/      pure logic: answer checking, review schedule
    db/          models and queries
  migrations/
  tests/
frontend/
  src/
content/
  pl/            everything about Polish: the list of sections and topics, rules, word lists,
                 exercises, stories, texts (JSON, validated on load)
docs/python/     short explanations of the backend, in Russian
compose.yaml
```

`domain/` imports neither FastAPI nor SQLAlchemy, so its rules are tested without a server or a database.

### Many languages, one app

Adding a language means adding `content/<code>/`. The code knows nothing about cases or tenses.

- `content/<code>/course.json` describes the home screen of a language: its sections in order, and
  the topics in each. Polish has a section with seven cases; German will have one with four, and
  its own section about articles.
- A section has a title and a list of topics. A topic has a code, a name in the language itself
  (`biernik`), a plain question in the language of explanations ("Whom? What?") and an example.
- Exercises and rule pages mark **what changes**, wherever it is: `kaw[ę]` in Polish, `d[en] Hund`
  in German. The screens do not assume that it is the end of a word.
- What does depend on the language is kept in one place for each: which letters count as forgotten
  marks when an answer is checked, and which dictionary the content script uses.
- A test loads a small second language made only for tests. If it needs a change in the code,
  the test fails.

The user sees a choice of target language only when there is more than one.

## 5. Data model

| Table | Key fields | Purpose |
| --- | --- | --- |
| `users` | id, display_name, target_language, ui_language, base_language, exam_date | One local user in the MVP |
| `sections` | language, code, position, title | A block of the home screen, for example `pl.cases` |
| `skills` | id, section, position, language, level, code, name, title | A topic, for example `pl.case.accusative` |
| `exercises` | id, skill_id, kind, payload (JSONB), content_version, checks, human_reviewed | Loaded from `content/` |
| `rules` | skill_id, payload (JSONB), content_version, checks, human_reviewed | The page of a topic: a rule or a word list, loaded from `content/` |
| `attempts` | id, user_id, exercise_id, answer, verdict, created_at | Append-only history |
| `review_cards` | user_id, exercise_id, stage, due_at, learned_at | What comes back, and when |
| `story_progress` | user_id, story_id, step, completed_at | Where the user stopped |
| `test_sessions` | id, user_id, started_at, finished_at, result (JSONB) | Mini test |
| `writing_drafts` | id, user_id, prompt_id, text, checklist (JSONB), updated_at | Writing practice |
| `content_reports` | id, user_id, exercise_id, comment, created_at | "Report a mistake" |

`user_id` is on every personal row from day one, so real accounts need no rework.
An attempt and its review card are saved in one transaction.

## 6. Rules

### Checking an answer

1. Trim outer spaces, collapse repeated spaces, ignore letter case and the final full stop.
2. Compare with the list of accepted answers.
3. If only Polish diacritics differ (`kawe` for `kawę`), the answer is **wrong**, with its own
   message: the ending is the point of the exercise.
4. Return the correct form and one short reason.

### Bringing mistakes back

- A wrong answer creates a card, or resets it: it is due in 1 day.
- The phrase is also repeated at the end of the same practice, until it is answered correctly.
  This does not move the card: it still comes back in 1 day. An answer cannot be undone.
- A correct answer to a due card moves it on: 1 day, then 7 days, then 30 days, then learned.
- A correct answer before the due date is saved, but does not move the card.
- There are no streaks, lives or penalties.

## 7. API

| Method and path | Purpose |
| --- | --- |
| `GET /api/home` | What is due today, all sections and topics with their progress |
| `GET /api/stories/{id}` | A story and the saved step |
| `PUT /api/stories/{id}/progress` | Save the step |
| `GET /api/skills` | The list of topics |
| `GET /api/skills/{code}` | A skill and its exercises, without the answers |
| `GET /api/skills/{code}/rule` | The rule page of a topic |
| `POST /api/exercises/{id}/attempts` | Check an answer and save it |
| `GET /api/reviews/due` | Cards that are due now |
| `POST /api/tests` | Start the mini test |
| `POST /api/tests/{id}/finish` | Check it; the server decides whether time is up |
| `PUT /api/writing/{prompt_id}` | Save a draft |
| `GET /api/progress` | Results by skill |
| `PATCH /api/me` | Change the interface or explanation language |
| `POST /api/reports` | Report a mistake in the content |
| `GET /api/health` | Container health check |

## 8. Interface

- The "living word" direction: very large type, two colours, the ending on a solid block.
- Phone and desktop are both designed; desktop shows the word and the explanation side by side.
- Works with the keyboard, visible focus, text contrast of at least 4.5:1, respects reduced motion.

### The home screen

The app opens on the home screen, and the name of the app in the header always leads back to it.

1. **Today**, at the top: how many mistakes are due, from all topics together, and one button to
   start. If nothing is due, it offers the topic the user left last, or a new one.
2. **Sections**, one under another. Each topic shows its name, the plain question it answers, one
   example with the changing part on a block, and its state in words: new, "4 of 10", or the
   number of mistakes to repeat. Colour is never the only sign.

- All seven cases are on the screen from the start. A topic that is not written yet is shown as
  "soon" and cannot be opened, so the user sees the whole map without dead ends.
- No topic is locked, and there is no forced order. The order on the screen is the recommended one.
- Every screen has its own address, for example `/pl/case/genitive`. The back button, reloading
  and bookmarks work, and leaving a topic in the middle keeps the saved answers.
- Topics are not hidden in a select. A select is only for settings, such as the language.
- On a phone topics are one column of large rows, on a desktop a grid.

### Motion

The app should feel alive and pleasant to return to. Motion is built together with each screen,
not added at the end. It shows what has changed; it never makes the user wait.

| Moment | What moves |
| --- | --- |
| A screen or a phrase appears | The phrase first, then the answers, one after another |
| Hover, focus, press | The control answers at once; nothing important is visible only on hover |
| An ending is chosen | The ending lands on its block. This is the main animation of the app |
| Right and wrong answers | Two different movements, both calm: a mistake is not punished |
| Loading | A placeholder in the shape of the coming content. It appears only if waiting is noticeable |
| The language changes | The old text gives way to the new one, without a jump of the layout |

- Durations and curves are shared CSS variables: about 150 ms for controls, 300 ms for content,
  up to 500 ms for the ending.
- Input is never blocked by an animation: a quick user can answer before it ends.
- Only `transform` and `opacity` are animated where possible, so that it stays smooth on a phone.
- With reduced motion turned on, things change without movement.
- CSS first. A library is added only for something that CSS cannot do.

### Controls

Controls are drawn in the style of the app, the language select included. A custom select must do
everything the native one does: arrows, Home, End, Enter, Escape, typing the first letter, visible
focus, correct roles for screen readers, and comfortable touch targets on a phone.

### Languages

Three settings are kept apart, because they answer different questions:

| Setting | Question | In the MVP |
| --- | --- | --- |
| `target_language` | What am I learning? | Polish |
| `base_language` | In which language are things explained to me? | Russian, English |
| `ui_language` | In which language are the buttons? | Russian, English |

- `ui_language` follows `base_language` until the user changes it.
- Interface texts live in `frontend/src/locales/{ru,en}.json`, with correct plural forms.
- A Polish exercise exists once. Its translation and reason are stored per base language:
  `reason: { ru: "...", en: "..." }`.
- Reasons are **written for each language, not translated**. A Russian speaker sees `-у → -ę`;
  an English speaker, whose nouns have almost no cases, first needs to see what a case does.
- An item is offered only in the languages it has been written for. There is no silent fallback.
- Progress belongs to the target language, so changing the base language loses nothing.
- A new base language is added with content files, without changing the code.

## 9. Quality and definition of done

- Domain rules: unit tests, including Polish letters and dates.
- API: integration tests against a real PostgreSQL.
- Many languages: a test loads a second language from test files only, see section 4.
- Content: a test validates every file, and fails if an exercise has no accepted answer, or has no
  reason or translation in Russian or English. It also fails if a topic has no rule page, or if a
  part of the page is missing in one of the languages.
- Locales: a test fails if a key exists in one language file and is missing in the other.
- Interface: one Playwright path from the home screen through a wrong answer to its return in
  "today".

The MVP is done when Ivan can:

- [ ] start it with one command;
- [ ] reach every topic from the home screen, and return to it from anywhere;
- [ ] finish three stories;
- [ ] read the rule of each grammar topic and open it again after a mistake;
- [ ] practise all seven cases, four verb topics and four word topics, and take the mini test;
- [ ] see a mistake come back (a development setting can move the clock);
- [ ] restart the containers and keep the progress;
- [ ] switch between Russian and English without losing progress;
- [ ] do all of this on a phone-sized and a desktop screen.

## 10. After the MVP

| Step | What it adds | Why the MVP does not block it |
| --- | --- | --- |
| Sign-in | Google OIDC with PKCE, server sessions, HttpOnly cookies, CSRF, CSP | Data already belongs to a user |
| Profile | A page with personal settings; the language select moves there | Settings are already stored per user |
| AI | Free text feedback, open dialogue, retrieval, evals | Services call checking through one interface |
| Voice | Listening tasks, spoken answers | An exercise `kind` can be added |
| Google Cloud | Public release | The app already runs in containers |
| Second target language | German A1: its own sections, rules and words | A language is a content folder, and a test proves it |
| More word topics | Numbers, clothes, home, city, travel, work | A topic is data, not code |
| More base languages | Ukrainian, Belarusian and others | Reasons are stored per language |

Sign-in must be finished before the app is available to anyone else.

## 11. Order of work

1. Repository, containers, CI, database, two languages, one exercise working end to end.
2. Sections and topics, one pull request for each line:
   1. the accusative as the model topic, then the genitive (done);
   2. the home screen, sections described in content, addresses for every screen, "today";
   3. the other cases: instrumental, locative, dative, nominative, vocative;
   4. the first word topic, drinks, as a model, then food, colours, family;
   5. verbs: present, past, future, aspect.
3. Stories, and the screen that compares all cases of one word.
4. Reading, writing, speaking cards, the mini test.
5. Phone, desktop and motion polish, full run-through, fixes.

Each step ends with a version that runs, and a short Python explanation in `docs/python/`.
