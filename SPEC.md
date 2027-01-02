# Langlify: MVP specification

Status: draft 4.

## 1. Goal

A language learning web app that a person can really study with. Polish is the first language,
German is the second, Spanish the third and French the fourth. The app is built for many languages: a language is a folder of
content, not a copy of the code.

There are two ways through the same content, and one progress history:

- **By level:** a roadmap from the first letters to B1, for someone who asks "what do I learn next?"
- **By section:** everything about one thing, for someone who knows what they need.

Sections are tabs. For Polish they are:

- **Cases:** all seven, each with a rule and practice.
- **Verbs:** present, past and future tense, verb aspect.
- **Words:** vocabulary by theme: drinks, food, colours, family. A theme grows with the level.
- **Stories:** Polish from zero (A1), told through short interactive stories.
- **Exam B1:** everything for the state certificate exam in one place: what is asked, the rules to
  know, listening, reading, writing, speaking and a mock test.

The MVP runs on a laptop, costs nothing and needs no external service.

### Not in the MVP

AI features, voice recording, payments, ads, native apps.
Section 10 says how each of them can be added later.

## 2. What the user can do

1. Open the app on a phone-sized or desktop screen, choose Russian or English as the language of
   explanations, say where to start (for example, from zero or with an exam ahead), and see the
   home screen: what to repeat today, and the roadmap.
2. Go back to the home screen from anywhere by pressing the name of the app.
3. Open any topic in any order. Nothing is locked.
4. Practise endings and get a one-sentence reason after every answer.
   Read the rule of the topic before practice, or open it after a mistake.
5. Compare the cases on one screen: one word, seven jobs, the ending changes in place.
6. Learn words by theme and level, together with the forms they take in a phrase.
7. Come back to what they have learned, from all topics, before it is forgotten. Mistakes come first.
8. Play three A1 stories. Answers are given by tapping or typing.
9. Prepare for B1 (section 3): set the exam date, see which required topics are still open, and
   practise every part of the exam.
10. Restart the containers and find all progress still there.

## 3. Content

### Levels

Levels follow the public standard for the state exams: annex 1 to the regulation of 14 February 2025
([Dz.U. 2025 poz. 217](https://eli.gov.pl/eli/DU/2025/217/ogl)). For each level from A1 to C2 it
lists the grammar, the themes and the kinds of text. It is our syllabus, so the roadmap is not
invented, and what a user learns for a level is what the exam asks at that level.

| Level | In one sentence | In the MVP |
| --- | --- | --- |
| A0 | Read, greet, ask "what is this?". Our own first step, close to Pre-A1 of the European scale: the state programme starts at A1 | Ten topics |
| A1 | Say who you are, order, buy, ask the way | Yes |
| A2 | Talk about yesterday and plans, ask someone to do something, compare | Topics that B1 needs |
| B1 | Tell a story, give an opinion, write a letter | What the exam asks |
| B2, C1, C2 | Precise and natural speech | After the MVP |

**A topic grows with the level.** It is made of parts, and a part has one level, its own page and its
own ten exercises:

| Topic | A1 | A2 | B1 | C1 |
| --- | --- | --- | --- | --- |
| Colours | red, yellow, green | shades: light, dark, beige | what a colour says: `blady`, `kolorowy` | pearl, terracotta, lemon |
| Genitive | `nie ma wody`, `do sklepu` | `potrzebuję pomocy`, `obok szpitala` | hard words: `tygodnia`, `ręki`, `imienia` | |

- The user opens one topic and sees its parts in order of level, with the progress of each.
- Everything written so far becomes the first part of its topic. Exercise ids stay the same, so
  no progress is lost.
- The level of a part comes from the standard. For example, the standard first asks for the dative
  and the vocative at A2, so they belong there, although the other five cases start at A1.
- A part that is not written yet is shown as "soon". Levels above B1 are not shown before they
  have content.
- The standard has no word lists. It names themes, and we choose the words: first the ones used most
  often, then the ones that make speech exact.

### The roadmap

The roadmap shows one level at a time, and inside a level the parts of all topics in the
recommended order: a case, then words to use it with, then a verb. It is the same content as in the
sections, in another order.

- Each level says in plain words what the user will be able to do after it.
- A level is a few **stages** of three to six parts. A stage has the name of what it teaches to do:
  "Order and buy", "Agree on a time". Only the stage with the next step is open, so the way ahead is
  short even when a level has thirty parts.
- One level is on the screen, first the chosen one. The others stand in a row above it with their
  progress, and open with one press. Nothing is locked: any part can be opened.
- "Continue" and "Start" stay at the chosen level or above it. A topic below it is offered only when
  nothing else is left.
- The first visit asks where to start, with one plain answer for each level: from zero, I know a few
  words, I can talk a little, I can talk about familiar things. It only chooses which level is open.
- An exam is a goal, not a level, so it is a separate answer: a user can be at B1 without an exam.
  The goal is shown above the roadmap. It can be changed at any time. There is no placement test in
  the MVP, but the test of any level can be taken at any moment.
- Progress is counted in parts: "5 of 12 done" in A1. The app does not say "you are A2":
  finished topics do not prove it. The test of the level comes closer.

### What a level means, and its test

Finishing every topic of a level in the app is not the same as being at that level. So each level has
a page that says it openly, and a test. It opens from the roadmap, under the topics of the level.

**The page** is a digest of the official programme in plain words: what to be able to say, write and
understand, the grammar and the themes. Each line has an example and the topics of the app that teach
it, or "no topic yet". It also says what no exercise can give, and links to the sources:

- The programme for **adults**: part II of annex 1 to
  [Dz.U. 2025 poz. 217](https://eli.gov.pl/eli/DU/2025/217/ogl). Part I is for children and teenagers
  and is different, so it is never used.
- The [descriptions of the Council of Europe](https://rm.coe.int/16809ea0d4), the same for every language.

**The test** has parts: listening, reading, grammar, words, and what to say in a situation. A0 has
letters and sounds instead of grammar. A level with a mock exam, like the Polish B1, has no second test.

- It asks what the programme asks, also when the app does not teach it yet. A test that follows our
  topics would only measure our topics.
- No clock. A question may be skipped. Answers and reasons come at the end, and the reason compares
  with Russian or English where that helps to remember.
- The result is counted by parts, because one strong part must not hide a weak one: the pass
  mark is the one of the official exam (50% in Polish, 60% in German and Spanish), 80% ("confident") is our own measure. Topics with mistakes follow, the
  ones with more mistakes first.
- The result is a guide, not a certificate: the test does not check speaking and writing.
- All tasks are our own. Tasks of official exams and textbooks are never copied.
- Only Polish has a copy of a state exam. The other languages have level tests, and that is enough.

**Writing and speaking.** The page of A0, A1 and A2 also has short tasks to write and to say, like the ones for
B1 on the exam tab: the points to cover, useful phrases, a checklist and a sample. A text is saved as a draft. A
spoken sample can be heard. The user assesses both, and nothing is recorded.

**Everything together.** Each level from A1 ends with a mixed topic: cases and verbs in new sentences, not told
which rule is needed. It is what a real sentence asks.

**For a new language** it is one file for each level, `content/<language>/levels/<level>.json`, written from
the official programme of that language, for example the Goethe-Institut for German, the Instituto
Cervantes for Spanish and France Éducation international for French.

**What the comparison has shown.** The programme asks for more than the app teaches:

| Level | Taught, but at a higher level than in the programme | Not taught yet |
| --- | --- | --- |
| A1 | | Nothing from the list of themes. Talks between two people are only in the test, and the list of words is our own |
| A2 | | Nothing from the list of themes. Writing about a person or an event has no practice of its own |
| B1 | | Every theme has words now, many only from A1 or A2. Longer texts to read and hear exist only in the exam tasks and stories |

A1 came first, because everything else stands on it. It now has twelve more word topics: about me and
jobs, questions and "please repeat", messages and forms, my day, days of the week, months, weather, looks
and character, shopping, the town, free time, holidays. Home, health, travel, adjectives, pronouns and
linking words start at A1 with a simple part, and their old part stays at B1 with its progress.
A2 followed: clothes, restaurants, invitations, phone calls, feelings and opinions, services, sights,
nature, school, media, groups with a man, and A2 parts for pronouns and linking words. Renting, the doctor,
luggage, comparing and adjectives in every case moved from B1 to A2, where the programme has them. So B1 is
the shortest level until nine word topics (opinions, telling a story, relationships, money, repairs, culture,
environment, society, formal letters) and four grammar parts (if, verbs of motion, reported speech, counting
people) were added.

### Exam B1

The adult B1 exam has a written part of at most 190 minutes, with four modules, and an oral part of
at most 15 minutes. Each module and the oral part must be passed with at least 50% of its points
(§ 14 and the pass rules of the same regulation). The minutes and points of one module are from
the official sample tests and can differ a little between sessions.

| Part | Time | Points | In the MVP |
| --- | --- | --- | --- |
| Listening | 25 min | 30 | Original texts read aloud by a recorded voice, with questions, checked by code |
| Reading | 45 min | 30 | Texts with questions, checked by code |
| Grammar | 45 min | 30 | Topic practice and the mock test, checked by code |
| Writing | 75 min | 30 | Prompt, timer, word count, checklist and a sample answer; the user assesses it |
| Speaking | up to 15 min | 40 | Task cards and a timer; no recording and no score |

The exam tab has, in this order:

1. **About the exam:** the parts, the time, the pass mark, and links to the official site and its
   sample tests. If the user has set a date, the number of days left.
2. **What to know:** the grammar and themes that the standard lists for B1, each linked to its topic and
   showing whether it is done. This is the roadmap of the exam, and it uses the same topics: a case
   practised for the exam is also done in its section.
3. **One page for each part:** how the tasks look, how to approach them, and practice.
4. **Mock test:** listening, reading and grammar, one after another, each with its own time. The
   server keeps the time, so a reload does not stop it. A recording can be played twice. Nothing tells
   how it goes until the last part is finished. Then: right answers in each part, whether that is the
   needed 50%, and every answer with its reason. There are two versions. The first is short, with less
   time, and the screen says so. The second is as long as the exam: 25, 45 and 45 minutes, 30 questions in
   each part, 5 + 5 + 8 tasks. Its kinds of tasks follow the sheets that the State Commission publishes from
   past sessions (short texts with a, b, c; TAK or NIE; missing pieces; titles; comparing; changing a
   sentence; prepositions from a box with one extra). The texts are our own.

The app never shows a predicted exam result. It reports only what it measured: listening, reading
and grammar.

**Recorded speech.** Every text with a button to listen has a file in `content/<language>/audio/`. The files are
made once, on a laptop, with the free program Piper (`tools/record_speech.py`), so listening sends nothing
to other services, costs nothing and sounds the same on every device. Recordings are a
little slower than real speech, except the B1 stories, which have its speed. Each language has a woman's and a
man's voice, and people in a dialogue get the one that fits. If a file is missing, the voice of the device
reads the text; if there is none either, the text is open for reading.

- The name of a file is a hash of its text. A phrase that was edited has no recording until it is made, and
  a test fails, so an old recording can never be played with a new text.
- The files are not in git: thousands of them for each language would stay in its history for ever. Each
  language has one archive in GitHub Releases, and `content/audio.json` names it by its checksum. The build
  downloads it, so the running app needs no network. When the app moves to a cloud, the same files can go to
  its file storage, and only the place where they are read from changes.
- Only voices with a free origin are used, and that includes the voice each was trained from. `gosia` and
  `kerstin` start from Hi-Fi TTS (CC BY 4.0), `darkman`, `thorsten` (medium) and `davefx` from `rdh` (CC0). The
  Spanish woman is from the Sharvard Corpus (CC BY 3.0), and the page about Spanish names it. The voice
  `thorsten` (high) and the low ones start from data for research or non-commercial use, so they are not.
- A synthetic voice is slower and cleaner than a real exam, and the page says so next to the link to
  official recordings. Recordings by real people come later.

**The rules are about to change.** The amended law on the Polish language
([Dz.U. 2026 poz. 676](https://eli.gov.pl/eli/DU/2026/676/ogl)) applies from 1 January 2027, and the
regulation of 2025 stops being valid on that day. The new one must name the parts, the time and the
standard again. On 22 December 2026 it had not been published. So the exam page stores the day of the last
check (`checked_on`) and a `notice`, and shows both. When the new regulation is published, the page, the
table above and the levels are compared with it, and the notice is removed.

**Our own texts.** `content/<language>/exams/practice/` has one file for each part that can be
practised: how to approach it, texts and questions. Official tasks are never copied. The text of a
recording is shown after the answers are checked, or at once if nothing can read it.

The user chooses the exam date from the official sessions, which are content too. Sessions in the past
are not shown.

### First content set

| Content | Amount |
| --- | --- |
| Stories | 11: one for A0, four for A1, three for A2, three for B1 |
| Case topics | 7: nominative, genitive, dative, accusative, instrumental, locative, vocative |
| Verb topics | 7: present, past and future tense, verb aspect, the imperative, the conditional, verbs of motion. Aspect has a second part, how to form a pair |
| Sentence topics | 8: adjectives (A1, A2), pronouns and linking words (A1, A2, B1), groups with a man and comparing (A2), `który`, conditions and reported speech (B1) |
| Word topics | 39 after the three of A0; the list for A1 is in "What a level means"; about 12 words in each part |
| Rule pages | 1 per grammar topic |
| Word lists | 1 per word topic |
| Exercises | 10 choices per topic; then 4 whole sentences in a grammar topic, or 2 replies and 2 sentences to hear in a word topic |
| First steps (A0) | 10: the alphabet, letters with marks, pairs of letters, greetings, reading, first sentences, signs, "I, you, he, she", question words, the three genders |
| Listening texts | 3 |
| Reading texts | 3 |
| Writing prompts with samples | 3 |
| Speaking cards | 6 |
| Mock test | 1: listening, reading and grammar |

All content is original. Official exam texts are not copied into the repository.

**From easy to hard inside a word topic.** Seven words are chosen, the last three are written from memory
(the options stay one press away). Then the words are used: two short talks, "what do you say back?", and
two sentences to hear and put together. The text of a sentence to hear is never sent before the answer.

**The translation must not be the answer.** It is hidden behind a button where the phrase itself says
enough: in replies, in sentences to hear, and in grammar topics from A2 where a whole word is chosen ("___
jestem zmęczony": `bo` or `ale`). In a word topic it stays, because it is the question: only the meaning
decides between "chleb" and "ser".

The table counts the first part of each topic. More parts are added where the B1 list needs them, one
pull request each.

### A page about the language

`content/<language>/about.json` is required for every language. It has a flag, one line for the list of
languages, three numbers, familiar words, places, four dates, what the language is famous for, and sources.
Every fact needs a source, and the page shows the day when we checked them. The texts are short and
friendly: this is a reason to like the language, not an article.

A flag is made of bands with a colour and a size, in rows or in columns. It is drawn next to the name of the
language and never instead of it, because a flag means a country, and many countries share a language.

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
6. **In real life:** a few ready phrases, to read and to hear. Word topics and letters can have them too.
   They show the topic at work, and no exercise repeats them.

What changes next to a noun (`tę nową kawę`) stands in a table of its own after the endings.
For verbs, part 4 has one table for each kind of verb instead: a model verb, all its persons with their
pronouns, and other frequent verbs that change in the same way. Part 3 is left out when the form does not
depend on another word.
A page does not try to list every word: it gives models and the most frequent words.

The headings lead the eye, and the examples under them are quieter: only the example of the idea is large.
The idea, the situations, the first two tables and the traps are always open. Signal words and the third
table on are for looking up: they are folded, and the closed line still names every word inside. In the
rule that opens after a mistake nothing is folded.

**A word in a phrase can be pressed** to see what it means and its dictionary form. The meanings stand in
`content/<language>/glossary.json`, one for every form that the phrases use, and a test finds a form
without one. German and Polish have it. The words are not buttons: with a keyboard one phrase takes the focus,
and the arrow keys walk over its words. Answers to choose and tests have no such help.

A topic always opens with this page, also when it is finished: the same press never leads to two
different screens. The button to the phrases stays at the bottom of the screen, so whoever wants only
the quiz is one press away from it. "Continue" on the home screen goes straight to the phrases. They
have their own address, `…/practice`, and "back" leads from them to the rule.

The page also opens from the feedback after a mistake. Opening it
during practice does not lose the current phrase, and it is not available before the answer, so
that the exercise stays an exercise. Rules follow the same language principle as reasons: written
separately for Russian and English.

### The cheat sheet

`/pl/cases/endings` shows the endings of all cases at once, to look through in a few minutes before an
exam. It opens from the section and from the exam page.

- One model word for each gender: `kawa`, `student`, `sklep`, `okno`. Singular or plural.
- Under each case: the words that ask for it, and the exceptions that are met most often.
- "Test yourself" covers the endings. A press shows one of them. Nothing is counted or saved.
- It is a part of the comparison file of a section, so another language can have one too, for example
  the articles in German.

### One word in every case

`comparisons/<section>.json` puts a few words through every topic of a section. The word fills the
screen, its ending stands on a block, and pressing a case changes only the ending. Under it: a
sentence, its translation and, where there is something to notice, a short note. The code does not
know about cases, so German can compare its own four in the same way.

### All tenses on one line

`/pl/verbs/tenses` shows how one verb changes over time. It opens from the top of the verbs section, in
every language that has a file `tenses/<section>.json`.

- The line goes from yesterday through now to tomorrow. "If only" stands at its end with an empty stop:
  it never happened. On a phone the line goes down.
- The user chooses a verb and a person. Only the marked parts change, in all tenses at once. Where a man
  and a woman say it differently, both forms are shown.
- A press on a tense opens when it is used, the words that often come with it, all persons, a recorded
  phrase, and a link to the topic that practises it.
- Polish pairs of verbs share one line: `czytałem` and `przeczytałem`, `będę czytać` and `przeczytam`.
- The code does not know which tenses exist. The Polish forms are checked with the dictionary.

### Stories

A story is a list of steps: a line of the story or of a person, or an answer of the user. An answer
is an ending to press or a word to type. After it the right phrase stays in the conversation, with a
short reason, and the story goes on: a mistake never stops it and is not repeated later. The place is
saved after every step. The user is never "he" or "she" in the text.

A story is a rehearsal of a real situation, not a joke with grammar in it:

- **One goal.** The user wants something: a coffee, a ticket, a repair, a job. The story ends when it is
  reached.
- **Sentences for next week.** Most answers can be said in real life with only a name, a number or a
  thing changed. A sentence that nobody needs belongs in the exercises, not here.
- **One small problem that really happens:** cash only, a late train, a word that is not clear. No
  talking animals, coincidences or people taken for somebody else.
- **Every line answers the line before.** Staff say what they really say, and somebody pays and says goodbye.
- **The key sentence belongs to the user,** and the sentence in the title is said in the story.
- **Help phrases are practised here:** "What does it mean?", "Again, please", "More slowly, please".

### Whole sentences

Choosing an ending is easier than speaking. So every grammar topic goes from easy to hard: ten
choices, then four sentences.

| Kind | What the user does |
| --- | --- |
| `order`, two | Puts mixed words together. One or two of them may be wrong forms of the same word |
| `correct` | Finds the one wrong word in a sentence and writes the right one. The new word is shown in the sentence while it is typed. The right form counts even if another word was pressed |
| `translate` | Writes the whole sentence. The words to use are given in their dictionary form |

- Word order in Polish is free, so a sentence has a list of accepted answers. Capital letters,
  commas and full stops do not matter.
- An answer that is right but missing from the list is a mistake in the content, not of the user.
- Word topics have no such sentences: there a word that comes back is typed.

### More practice

Fourteen phrases are enough to understand a topic and not enough to remember it. So a topic has a second,
optional set behind the button "More practice":

- in a word topic it is every word of the list, each in its own phrase. The app makes these exercises from the
  list, so a new word needs no extra work, in any language. The wrong options are words of the same list, the
  ones that look most alike first;
- in a grammar topic it is a file in `content/<language>/more/`, written as the other exercises are;
- ten phrases at a time, and after them ten more. When all are known, any ten;
- a topic is finished without them, and the progress does not count them. What was answered comes back for
  repetition like everything else.

### The first steps

A0 is for somebody who cannot read a single word of the language. The test for it is a language that you
know nothing about: after A0 you can read a word aloud, greet people and ask what something is.

Every language has a section for its sounds, first in the course. Its topics have a page of letters
instead of a rule, and ten exercises:

- a page is made of groups; a card in it has the sign, what it sounds like in the user's own language,
  a word that has it, and a button that reads the word aloud;
- the sign can be a letter, letters that make one sound, or a whole word to read;
- in an exercise the word can be heard before the answer. This is the only case when the solution
  reaches the browser early: hearing it is the task. The question also describes the sound in words,
  because not every device has a voice;
- a sound is always chosen, never typed;
- before A1 the user has seen "I, you, he, she" with the verb "to be", and that things are "he", "she" or "it".
  Official programmes have no A0: they put both at the very start of A1. We give a first look at A0, with a
  table and the few words from the topics before it, and the full rules stay at A1. Without this look the first
  topic of A1, "about me", is a list of words that nobody has explained;
- right after "I, you, he, she" come the question words, all in one table: who, what, where, where to, where from,
  when, how, why, how much. Each has a question and a short answer, and the exercises go from the answer back to
  the question. The topics of A1 practise them again together with requests.

The order depends on the language: how to read comes first, greetings as soon as they can be read. A
language with another script needs more topics here, for example one for each group of letters.

### Word topics

A word topic has the same shape as a grammar topic, so that the user learns the app only once: a
page to read, ten exercises, mistakes that come back. Instead of a rule, the page is a word list:

- the word, its translation and one short phrase where it is used;
- what is needed to use it: the gender for a noun, the three forms for an adjective, and a note if
  something surprises;
- A0 in Polish has three word topics, greetings, first sentences and signs. Notes there also say how to read a word;
- after the words, a few ready phrases for the same situation;
- no pictures. In the topic of colours, a plain square shows the colour itself. The name is always
  next to it, so colour is never the only sign.

**An exercise never repeats a phrase of its own page**, in a word topic or a grammar one. Somebody who has
just read `Pomagam bratu` has to think again only if the task says `Pomagam sąsiadowi`. A test compares them.

Exercises ask for the word inside a phrase, not for a bare translation. The first time the word is
chosen. When it comes back, in the same practice or on another day, it is typed: remembering is harder
than recognising, and it is what a conversation needs. The options are one press away, for example
for somebody without the special letters on the keyboard.
The words are reused in grammar topics: `kawa` learned in drinks is the `kawę` of the accusative.

### German, the first steps

**What a beginner needs first.** Seven things block the first real talk in German, so A1 starts with them,
and not with a full table of cases:

1. **The article is a part of the word.** `der Tisch`, never `Tisch`. Every word list shows it.
2. **The verb is always second.** Without this rule even a simple "today I am..." is wrong.
3. **Two verbs make brackets:** `Ich möchte einen Tee trinken`. The listener has to wait for the end.
4. **Two kinds of "not":** `nicht` and `kein`.
5. **Phrases that save a talk:** "once more, please", "slowly, please", "what does it mean?".
6. **Numbers are said backwards:** `einundzwanzig` is "one and twenty", and `halb acht` is 7:30.
7. **Only two changed cases at first:** `den` for what you see or buy, `dem` for with whom and where.

**What the page shows.** The way through A1 is made of things to do, not of grammar: meet people, talk about
the family, order and buy, make plans and get there. Each stage mixes words with the one rule that they need.
Every word and phrase can be heard, and every word topic ends with short talks.

`content/de` has 70 topic parts: 8 at A0, 28 at A1, 16 at A2 and 18 at B1. Nouns are always shown with their
article. The A1 themes and words follow the word list of the Goethe-Institut; the sentences are our own.

| Level | Grammar | Themes |
| --- | --- | --- |
| A1 | articles, present tense, word order, `nicht` and `kein`, Akkusativ, Dativ, `mein`, verbs that split, requests (`Komm!`), the past with `haben` | about me, questions, family, home, colours, food, numbers, shopping, time, town, my day and work, health, months and dates, messages and forms, free time, weather |
| A2 | the past with `sein`, `war` and `hatte`, `weil`, `dass`, `wenn`, comparison, `sich`, place and direction, endings of adjectives | travel, invitations, clothes, restaurant, forms and offices, school and exams, looks and character, music, films and sport |
| B1 | relative clauses, `würde`, passive, Genitiv, `zu` and `um ... zu`, `obwohl` and `trotzdem`, the past in stories (`ging`, `kam`), `nachdem`, `bevor` and `als` | feelings, looking for a job, opinions, media, environment, renting and neighbours, education, insurance and money, traditions and society |

Every level has a page and a test: 17 questions at A0 and 37 at each of A1, A2 and B1. B1 has its own test because
German has no mock exam: only Polish prepares for a state exam. The pass mark is 60%, as in the Goethe-Zertifikat. The abilities and themes follow the
[programme of the BAMF](https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Integrationskurse/Kurstraeger/KonzepteLeitfaeden/rahmencurriculum-integrationskurs.html)
and the word lists of the Goethe-Institut. That programme has no grammar by level: for A1 we use the list of the Austrian
ÖIF, for A2 and B1 the grammar is our own choice.

There are 13 stories: one at A0, three at A1, five at A2 and four at B1. Every level has writing and speaking tasks
(24 in all), and A1, A2 and B1 end with a topic that mixes everything before it.

Every ability on the four level pages now leads to a topic.

**Next, in this order:** a native speaker reads the texts, one word in every case, second parts of the topics that exist.

Before publishing, LanguageTool checks the spelling and the grammar of all German texts, and the gender of every
noun is compared with Wiktionary. LanguageTool misses some wrong endings, so it is not enough. No native speaker has read the texts yet.

### French

The French of France, A0 to B1, in the same order of steps as the other languages. Differences of Belgium,
Switzerland and Canada are mentioned where people will hear them (`septante`, `nonante`). Sounds come first, because most last
letters are silent. There are no recordings yet: the device reads aloud, and a listening exercise without any voice
shows the translation instead. An answer may have a curly apostrophe or `oe` for `œ`.

### Spanish, the first steps

**Which Spanish.** The one of Spain, as in the programme of the Instituto Cervantes: with `vosotros`, `coche` and
`ordenador`. Where Latin America differs in something important, a note says so.

**What a beginner needs first.**

1. **The end of the verb says who.** `Hablo` is a whole sentence, so `yo` is left out.
2. **Two verbs for "to be":** `soy` for who and what, `estoy` for how and where. `Hay` is for what exists.
3. **The article and the adjective follow the noun:** `la casa blanca`, `los coches blancos`.
4. **Liking works the other way round:** `me gusta`, "it is pleasing to me". Pain works the same: `me duele`.
5. **A question needs no extra word,** only `¿` and the voice.

`content/es` has 78 topic parts: 8 at A0, 33 at A1, 17 at A2 and 20 at B1. There is a page about the language, four
keys for Russian and four for English speakers, a page and a test for each of the four levels (17 questions at A0, 37
at the others, the pass mark is 60%, as in the DELE exam), 17 writing and speaking tasks and eight stories. A1, A2 and
B1 end with a topic that mixes everything before it. There is no mock exam: only Polish prepares for a state exam.

| Level | Grammar | Themes |
| --- | --- | --- |
| A1 | gender, plural, adjectives, `mi` and `su`, `este` and `ese`, present tense, `ser` and `estar`, `hay`, verbs with odd forms and with a new vowel, `gustar`, `me levanto`, `voy a` and `tengo que`, questions, small words | about me, questions, family, looks, home, colours, food, numbers, shopping, time, dates, town, my day and work, health, free time, weather, messages |
| A2 | `he comido`, `comí`, `comía`, `estoy comiendo`, requests (`ven`, `venga`), `lo`, `la`, `le`, comparison, `hay que`, `por` and `para` | clothes, restaurant, travel, post office and bank, invitations, studying, nature, films and sport |
| B1 | two pasts in one story, `había comido`, future, `me gustaría`, the subjunctive after a wish, a doubt and `cuando`, `no hagas`, `el que` and `lo que`, `si tuviera`, reported speech, `acabo de` and its family | looking for a job, renting, opinions, feelings, news, the environment, the doctor, money and rights |

The goals and the grammar follow the [curriculum of the Instituto Cervantes](https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_a1-a2.htm).
Verbs with a new vowel, `me levanto` and `voy a` are at A2 there. We teach them at A1, because nobody can talk about
their day or their plans without them. The B1 list is on [its own page](https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_b1-b2.htm).

**Next:** a native speaker reads the texts, then more practice in the topics that exist.

LanguageTool has checked the spelling and the grammar, and the gender of every noun is compared with Wiktionary. No
native speaker has read the texts yet.

### Checking the Polish without a native speaker

No fluent reviewer is available yet, so every item, rule pages included, goes through three checks:

1. **Dictionary:** inflected forms used as answers or shown in rule tables are looked up in a
   Polish morphological dictionary (Morfeusz) by a developer script. It is not part of the running
   app.
2. **Sources:** each grammar topic lists the reference pages its rule was checked against.
3. **Second reading:** every sentence is re-read separately from writing it, looking for unnatural
   phrasing and for a second answer that would also be correct.

Each item stores `checks` (which of these it passed) and `human_reviewed`, which stays `false` until
a fluent speaker has read it. After every
answer there is a "report a mistake" button. It saves the exercise and a comment in the database of
the app, and `python -m app.reports` prints them.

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
  A topic has parts, each with a level.
- The levels of a language, their descriptions and the order of the roadmap are in the same file. An
  exam is content too: its parts, and the list of topics it requires.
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
| `users` | id, display_name, target_language, ui_language, base_language, level, exam, exam_date | `target_language` is what the user learns now, `level` is only the level opened in the roadmap, `exam` is the goal |
| `paused_languages` | user_id, language, level, exam, exam_date | The level and the goal in a language left for another one. They come back with it |
| `languages` | code, position, name, title, hello, about | What can be learned, loaded from `course.json` |
| `sections` | language, code, position, title, comparison (JSONB) | A tab, for example `pl.cases` |
| `topics` | code, section, position, name, title, example | What the user sees as one topic, for example `pl.case.accusative` |
| `skills` | id, topic, position, language, level, code | A part of a topic at one level: one page and ten exercises |
| `exercises` | id, skill_id, kind, payload (JSONB), content_version, checks, human_reviewed | Loaded from `content/` |
| `rules` | skill_id, payload (JSONB), content_version, checks, human_reviewed | The page of a topic: a rule or a word list, loaded from `content/` |
| `attempts` | id, user_id, exercise_id, answer, verdict, created_at | Append-only history |
| `review_cards` | user_id, exercise_id, stage, due_at, learned_at | What comes back, and when |
| `stories` | code, language, position, payload (JSONB) | Loaded from `content/` |
| `story_progress` | user_id, story, step, completed_at | Where the user stopped. `completed_at` stays when a story is read again |
| `test_sessions` | id, user_id, exam, test, started_at, parts (JSONB) | Tries of the mock test: when each part started, whether it is finished, the answers. The result is counted when it is read |
| `writing_drafts` | user_id, prompt, text, checked (JSONB), updated_at | Writing practice. `prompt` is the exam, the part and the id |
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

### Bringing phrases back

- A wrong answer creates a card, or resets it: it is due in 1 day.
- The phrase is also repeated at the end of the same practice, until it is answered correctly.
  This does not move the card: it still comes back in 1 day. An answer cannot be undone.
- A phrase that was right the first time also comes back: it starts from 7 days. One right answer does
  not mean that a word stays.
- A correct answer to a due card moves it on: 1 day, then 7 days, then 30 days, then learned.
- One repetition has at most 20 phrases, so that a week away does not turn into a wall. Mistakes come
  first, then the rest from the oldest, and topics take turns: a topic must not give away the answer.
- A correct answer before the due date is saved, but does not move the card.
- There are no streaks, lives or penalties.

## 7. API

| Method and path | Purpose |
| --- | --- |
| `GET /api/languages` | What can be learned. Open before signing in |
| `GET /api/home` | What is due today, the roadmap, all sections and topics with their progress |
| `GET /api/plan` | The goal for a day, and seven days with what was done and what comes back |
| `GET /api/exams/{code}` | The parts of the exam, its dates and the topics it requires. The progress of topics comes from `GET /api/home` |
| `GET /api/exams/{code}/parts/{part}` | How to approach a part of the exam, and its texts with questions, without the answers |
| `POST /api/exams/{code}/parts/{part}/tasks/{task}/check` | Checks all answers to one text and explains them. Nothing is saved |
| `GET /api/stories/{code}` | A story and the saved step. An answer is hidden until its step is behind |
| `POST /api/stories/{code}/steps/{number}/answer` | Check an answer; nothing is saved |
| `PUT /api/stories/{code}/progress` | Save the step |
| `GET /api/skills/{code}` | A skill and its exercises, without the answers |
| `GET /api/skills/{code}/rule` | The rule page of a topic |
| `POST /api/exercises/{id}/attempts` | Check an answer and save it |
| `GET /api/reviews/due` | Cards that are due now |
| `GET /api/sections/{code}/comparison` | One word in every topic of a section |
| `GET /api/exams/{code}/tests/{test}` | The latest try. Tasks only of the part that is running, results only at the end |
| `POST /api/exams/{code}/tests/{test}/parts/{part}/start` | Start a part. The first one starts a new try |
| `PUT /api/exams/{code}/tests/{test}/parts/{part}/answers` | Save or finish; the server decides whether time is up |
| `DELETE /api/exams/{code}/tests/{test}` | Forget an unfinished try |
| `PUT /api/exams/{code}/parts/{part}/prompts/{prompt}/draft` | Save the draft of a text and its checklist |
| `PUT /api/levels/{code}/prompts/{prompt}/draft` | Save the draft of a text for a level |
| `GET /api/progress` | Results by skill |
| `PATCH /api/me` | Change the interface or explanation language, the level, the exam or its date |
| `POST /api/reports` | Report a mistake in the content |
| `GET /api/health` | Container health check |

## 8. Interface

- The "living word" direction: very large type, two colours, the ending on a solid block.
- Phone and desktop are both designed; desktop shows the word and the explanation side by side.
- Works with the keyboard, visible focus, text contrast of at least 4.5:1, respects reduced motion.

### Home, tabs and topics

The app opens on the home screen, and the name of the app in the header always leads back to it.
Under the header there is one row of tabs, the same on every main screen:

| Tab | What is there |
| --- | --- |
| **My way** (home) | "Today" and the roadmap |
| **Cases**, **Verbs**, **Words**, **Stories** | All topics of the section |
| **Exam B1** | Section 3, "Exam B1" |

- **A theme is not a tab.** Drinks and colours are inside Words. Themes will grow to dozens and
  tabs will not, so the row stays short. A new tab appears only for a new kind of content.
- On a phone there are four links at the bottom, under the thumb: Path, Topics, Stories, Exam.
  Topics is a list of all sections. The bar is hidden during practice, as the tabs are.
- A screen without tabs has one link back at the top, the same everywhere.
- A button that opens a topic says what it is about in plain words ("Who is it? What is it?"). The
  name from the grammar books stands under it, smaller.
- After an answer the right option is white and the wrong one is crossed out. Inside an
  exercise pink means "chosen" and nothing else. A full pink field means that a practice is finished.
- Tabs come from `course.json`, so German shows its own.
- Each tab has an address, for example `/pl/cases`. They are links: the back button, bookmarks and
  opening in a new browser tab work. During practice the tabs are hidden, so that nothing distracts.

**What to learn** is the first question of a new user, before the level. Each language is a large card that
says hello in its own words. Later the choice is in the account menu ("Learning: Polish") and in the
settings, at `/learn`. The level, the goal, the roadmap, the mistakes and the stories belong to a language: another
one starts from its own first question, and everything is in its place after coming back. The list comes
from the content, so a new language needs no code. The sign-in screen names the languages too, and greets in each of them (`components/LetterCloud.tsx`).

**Today**, at the top of the home screen: how many phrases are due, from all topics together, and
one button to start. If nothing is due, it offers the topic the user left last, or the next one of the
roadmap. **The next step is the title** ("Who is it? What is it?"), with one example: the largest words on
the screen say what to do. After the first answers there is a **week**: seven small squares for
yesterday, today and five days ahead, with the number of phrases that come back. A square is a button. It opens a
panel, on the right of a wide screen and at the bottom of a phone, which says in words what the number means: how
many phrases, why (mistakes, or right answers to check again) and from which topics. Today it also shows how many of
the 15 phrases of the day are done. Only the language being learned counts. It is a reason to return and never a
streak.

**For a day without time** there is "One minute: 5 phrases" under the main button: what is due, then new
phrases, with an end of its own that says it is enough for today. When something is due, a second link leads on to
the next topic, so a repetition never stands in the way. Under Today there are four doors: a **story** (the one left
in the middle, or the next one of the level), the **hook of the day**, the keys and the facts about the language.

**A hook** is a note that ties a word to a word of Russian or English: `kommen` and come, `azul` and «лазурь». In the
content it has `"hook": true`. At most a third of the words of a topic have one. The home screen shows one hook a
day, only from topics that have been started. A hook must be true: the origin is checked in a dictionary, and a
word that only looks alike is called a false friend.

**The keyboard** is enough for a whole topic or story: 1, 2 and 3 choose an option, Enter goes on.

**The way through a level** has no dead end. When the topics of the user's level are done and nothing is
due, Today leads to the test of the level (or to the mock exam, if the level has one). After a weak
result it leads to the topics to repeat and to another try, after a good one to the next level. The test
is an offer: a link beside it goes on without it.

**A section** shows its topics as large rows on a phone and as a grid on a desktop. Each topic has its
name, the plain question it answers, one example with the changing part on a block, its levels, and
its state in words: "4 of 10" or the number of phrases to repeat. Colour is never the only sign.

A section with more than twelve topics has a filter by level and opens on the level of the user. Its rows
are compact: only a topic in progress shows its example.

**A topic** shows its parts by level. If there is only one, it opens at once, without an extra step.

- All seven cases are visible from the start. What is not written yet is "soon" and cannot be opened,
  so the user sees the whole map without dead ends.
- No topic is locked, and there is no forced order.
- Every screen has its own address, for example `/pl/case/genitive`. Leaving a topic in the middle
  keeps the saved answers.
- Topics are not hidden in a select. A select is only for settings, such as the language.

**The finish** of a practice shows what was learned, not only that it is over: one phrase from it in large
type, a corrected mistake first. Under it are true numbers: how many phrases, how many were right at
first try, how many come back tomorrow. Then one main button, the next topic, and quiet links.

### The phone look

A phone has its own layout and two themes, a dark and a light one. It follows the system, and the settings
can fix one of them. A wide screen keeps the green look for now and will follow later.

- **One thing to do.** The coloured top of the home screen has one phrase, its topic and one button. Under it
  are two short ways (what comes back, or one minute, and a story) and the steps of the open stage. The whole
  way opens with a button.
- **The title is a phrase, not a term.** "Piję kaw[ę]" says at once what the topic teaches. The name and the
  question stand under it in small letters. The phrase is the example of the topic, in italics.
- **Italics are the learned language**, upright letters are explanations. The large condensed letters stay
  only in exercises, where the phrase is the main thing on the screen.
- **A topic has four parts**, one at a time: idea, forms, traps, phrases. Over an exercise the whole rule is
  open, because somebody looks for one word there.
- **An exercise:** the phrase at the top, the answers under the thumb. After an answer a coloured sheet comes
  from the bottom with the reason, and "Next" is always in the same place.
  The cross leads straight home.
- **The other screens** share one coloured top with the way up, the name and a line about it. Lists are quiet:
  names are dark, the level stands on the right. A story is a chat with the answer at the bottom. Long parts of
  the exam and of a level are folded, and the first one is open.
- **How far it is** is always a round line inside its card, with the same distance from every edge.
- Pink no longer marks everything. It marks endings, the chosen thing and the main button of the dark theme.
- All colours are roles (`--ground`, `--text`, `--accent`, `--fill`, `--go`) in `styles.css`; `phone.css` only
  gives them other values.

### Motion

The app teaches how the end of a word changes, so the letters themselves move. This is its own
language of motion, not a set of fades:

| Moment | What moves |
| --- | --- |
| A screen opens | The letters of its title grow from thin to heavy, one after another |
| The pointer over a title | Letters near it become thin, and heavy again when it leaves |
| Something from a list is opened | Its row grows into a pink curtain with its name. The screen changes behind it, and the curtain leaves in columns |
| A list of topics | The ending in every example turns through other endings, like a reel, and stops on its own. Again under the pointer |
| An ending is chosen | It flies from its button into the word and lands with a spring |
| A right answer | Small blocks fly out of the ending. After a mistake nothing flies: it is not punished |
| A practice is finished | A pink field rises over the whole screen, and the ending of the learned phrase turns like a reel once |
| Another tab | The block under the tab springs to the new one |
| Loading | A placeholder in the shape of the coming content, only if waiting is noticeable |

- Clicks go through the curtain. The new screen can be used about 0.4 s after the press; the rest
  of the motion does not block anything.
- Going back is quick and has no curtain.
- A title keeps its size while its letters change, so nothing below it jumps.
- Screen readers get whole words, never single letters.
- The setting is "like the system", on or off. It is kept on the device, not in the account: it is
  about the battery. `/?motion=on` and `/?motion=off` change it too.
- No library: the browser's own animations and one variable font are enough.
- Every left edge stands on one line: the logo, the tabs, titles, texts and buttons. An open tab has a line under it on a wide screen and a plate only in the bar of a phone.
- One look for all screens: five text sizes, 12 px corners for what is pressed, 4 px for a marked piece of a word, and 2 px lines. They are variables at the top of `styles.css`.

### Sound

- After an answer in practice, in a story and in the language keys there is a short sound. Right: two
  warm notes that go up. Wrong: one low, soft note. It never replaces the text.
- Tests and the mock exam are silent, because they show the results only at the end.
- A phrase that is being read aloud always wins: the sound does not play over it.
- The switch is in the settings and belongs to the device. The sounds are on until they are turned off.
- The browser makes the sounds itself: no files, no licences.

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
- [ ] reach every topic both from the roadmap and from its tab, and return home from anywhere;
- [ ] open the exam tab, see which required topics are still open, and practise all five parts;
- [ ] finish three stories;
- [ ] read the rule of each grammar topic and open it again after a mistake;
- [ ] practise all seven cases, four verb topics and four word topics, and take the mock test;
- [ ] see a mistake come back (a development setting can move the clock);
- [ ] restart the containers and keep the progress;
- [ ] switch between Russian and English without losing progress;
- [ ] do all of this on a phone-sized and a desktop screen.

## 10. After the MVP

| Step | What it adds | Why the MVP does not block it |
| --- | --- | --- |
| Accounts | Sign-up, sign-in, profile, settings, sign-out: see "Accounts" below. Email and password and Google are done | Data already belongs to a user, and one function knows who it is |
| AI | Free text feedback, open dialogue, retrieval, evals | Services call checking through one interface |
| More levels | B2, C1, C2, and more parts of every topic | A level is a field of a part |
| Placement test | Finds the level to start from | The roadmap already opens at a chosen level |
| Voice | Recordings by real people, spoken answers | An exercise `kind` can be added |
| Google Cloud | Public release. Done: Cloud Run and Neon, see [docs/deploy.md](docs/deploy.md). A separate qa copy is next | The app already runs in containers |
| Second target language | German A1: its own sections, rules, words and [keys](#keys-to-a-language) | A language is a content folder, and a test proves it |
| More word topics | B1 parts of the themes that have only A1 or A2 ones | A topic is data, not code |
| More base languages | Ukrainian, Belarusian and others | Reasons are stored per language |

Accounts must be finished before the app is available to anyone else.

### Keys to a language

Done for Polish. Every language has a few patterns that open hundreds of words at once to
somebody who already knows another one. They are the first thing to show at A0: ten minutes, and the
new language stops looking foreign.

**How it works.** A key is one pattern on one screen:

1. Three pairs appear one after another: `ręka – рука`, `ząb – зуб`, `pięć – пять`. Nothing is
   explained yet.
2. A new word appears, and the user guesses its meaning from the pattern.
3. Only then comes the rule in one sentence, with an honest limit: where the pattern does not work.
   Three to five common words that break it follow under "Watch out", because exceptions are what
   people remember.

The keys that were found stay on a small shelf on the home screen. Later, when a word in any topic
follows a key, the answer screen may remind of it.

**The keys depend on both languages**, the one that is learned and the one the user knows:

| Learned | Known | Keys |
| --- | --- | --- |
| Polish | Russian | `ą`, `ę` and `у`, `я`: `ręka – рука`, `pięć – пять`. `rz` and `р`: `rzeka – река`, `morze – море`. `ło`, `ro` and `оло`, `оро`: `głowa – голова`, `krowa – корова`. False friends: `dywan` is a carpet |
| Polish | English | Letters and sounds: `w` is read as v, `ó` as `u`, `rz` as `ż`. International words: `-cja` and `-tion`: `stacja – station` |
| German | English | Shifted sounds: `Wasser – water`, `Pfeffer – pepper`, `zehn – ten`. Long words taken apart: `Hand` + `Schuh` = `Handschuh` |
| German | Russian | Long words taken apart. The verb is always second: `Heute trinke ich Kaffee` |
| Spanish | English, Russian | `-ción`, `-tion` and `-ция`: `nación – nation – нация`. `-dad` and `-ty`: `universidad – university`. The verb shows who acts, so `yo` is left out |
| French | English, Russian | Thousands of words English took from French, and `багаж – bagage`, `этаж – étage`. The hat over a letter hides an old s: `forêt – forest`. Endings are written but silent, so spelling and sound are learned apart |

**In the content.** A folder `keys/` in the language, next to `rules/`. Each file names the known language,
and a course without keys simply does not show them. The code knows nothing about a particular pair.

**A new language is ready to open** when it has: `course.json` with its sections, the keys for Russian and
English, the A1 topics with rules and exercises, one word topic, a cheat sheet of its main table (cases in
Polish, articles in German, verb endings in Spanish), and a dictionary that can check its forms.

### Accounts

**Nothing can be done before signing in.** Without an account every address opens the sign-in screen,
and after signing in the user gets to the address they wanted. Next to the form
letters of many alphabets drift in the air and gather into a greeting (`letters.ts`), by name once the name is
typed. Every three seconds the letters flow into
the greeting of the next language of the server, round and round. The languages are buttons under the word:
pink is the chosen one, and a pressed one stays longer. The parts of the form glide between sign-in and
sign-up. Where the
system asks for less motion the word stands still, and a button on the screen starts it. On a device where
nobody has signed in yet the form offers to sign up, later it offers to sign in. The question "where do you start?"
comes right after sign-up.

| Screen | What is on it |
| --- | --- |
| Sign-up | Name, email, password. The language of explanations can be chosen here, because nothing is known about the user yet |
| Sign-in | Email and password. A wrong email and a wrong password give the same message |
| Profile | Name, first letter, level and goal, what has been learned |
| Settings | Language of explanations, language of buttons, theme on a phone (as the system, light, dark), motion (as the system, on, off), sound after an answer (on, off), password, delete the account |

**The header.** An icon and the name of the user take the place of the language select. They open a
menu: "Profile", "Settings", "Sign out". It follows the rules of "Controls". The final layout is
decided with the user when this step starts.

Two steps, each with its own pull requests:

1. **Email and password with JWT.** Done.
   - The access token lives for 15 minutes. The refresh token lives for 30 days, is replaced each time
     it is used, and only its hash is stored. Using an old one closes that session.
   - Both are in `HttpOnly`, `Secure`, `SameSite=Lax` cookies: a script on the page cannot read them.
     Requests that change something also check `Origin`.
   - Signing out deletes the refresh token on the server, not only the cookie.
   - Passwords are hashed with Argon2id. Sign-in attempts are limited.
2. **OAuth 2.0: "Continue with Google"**, through OpenID Connect with PKCE. Done. The button is shown
   only where the keys are set. After it the app gives the same two tokens.
   - `state`, `nonce` and the PKCE verifier wait in a signed cookie for 10 minutes and work once.
   - The ID token is checked: signature, issuer, app, time, `nonce`. The person is known by `sub`, not
     by the email, because an email can change.
   - An account with the same email is joined only if Google has confirmed the email and the user has
     entered the password once.
   - An account without a password is deleted after typing its email.
   - How it works and how to get the keys: [docs/google-sign-in.md](docs/google-sign-in.md).

| Table | Key fields | Purpose |
| --- | --- | --- |
| `users` | + email (unique, kept in lower case), password_hash (empty for Google only), created_at | The account |
| `refresh_tokens` | token_hash, session_id, user_id, expires_at, used_at | Open sessions. Tokens of one session share `session_id` |
| `failed_sign_ins` | email, created_at | Five failures in 15 minutes stop attempts for that email |
| `oauth_accounts` | provider, subject, user_id, created_at | The Google account that opens this one |

- `get_user` in `backend/app/api/deps.py` is the only code that has to learn who the user is.
- Progress made before accounts belongs to the local user. The first account on that computer takes it.
- Tests prove that one user can never read or change the data of another.
- To decide before this step: how to send email for a forgotten password without paying for it.

## 11. Order of work

1. Repository, containers, CI, database, two languages, one exercise working end to end. Done.
2. The home screen, seven cases, drinks. Done.
3. Food, colours, family: the first parts, A1.
4. Tabs, topics with parts, levels and the roadmap. The first visit question. One pull request for
   the data and one for the screens.
5. Exam B1, one pull request for each line:
   1. the tab: about the exam, what to know, the exam date;
   2. listening and reading;
   3. writing and speaking.
6. Verbs: present, past, future, aspect. Then the parts that the B1 list still needs.
7. The mock test: it needs the verbs. Done.
8. A0. Done. The screen that compares all cases of one word. Done. Stories. Done.
9. Numbers and time: how many, what time, which one, dates and years. Every language gets this
   section, with its own traps: French counts 97 as 4 × 20 + 17. Done for Polish.
10. Phone, desktop and motion polish, full run-through, fixes.
11. Accounts with email and password. Done. Then Google. Done.
12. B1 grammar beyond cases and verbs, in its own section "Sentences", and the first four B1 themes.
    Done. Then the other themes, one pull request for two or three of them.
13. The missing A1, A2 and B1 topics. Done.
14. **One language to the end.** No new language starts until Polish goes from zero to B1 without gaps:
    every level listens, reads, writes and speaks, old phrases come back, and a native speaker has read the
    texts. Done: repetition and the way through a level, stories at every level, writing and speaking at
    every level, mixed topics, a full-length mock exam. Left for people: a native speaker. German follows by
    the same list. Done, except the native speaker; it has level tests and no mock exam.

Each step ends with a version that runs, and a short Python explanation in `docs/python/`.
