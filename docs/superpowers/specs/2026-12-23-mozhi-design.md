# Mozhi: design (no-AI app)

Date: 2026-12-23. Status: waiting for approval.

## 1. Why

A Tamil speaker who does not know a language should be able to open Mozhi,
study every day, and grow step by step until they use that language well.
Mozhi must train the person, not only show phrases.

The learner: Tamil native, reads Tamil script, English about B1, coding
beginner, mid-range Android phone and Windows laptop, 20-30 minutes a day.

## 2. Decisions

- The app has **no AI inside**. No AI service, no model, no API key, no server.
- AI helps **write the content files** while we build. Every item starts as
  `ai_draft` and shows a "Not verified" badge until a native speaker checks it.
- It is an **installable website** (PWA). It works offline after the first load.
- Running cost target: Rs 0 a month. No payment card.
- Languages: Hindi, English, Telugu, Kannada, Malayalam, French, and Japanese
  (built as a switch, off at start).

This replaces the earlier plan (Telegram bot + Claude API). The tutor prompt
("Part B") does not run in the app. We use it as the style guide for content.

## 3. What Mozhi can and cannot do

| Level | What the app trains | What the learner also needs |
|---|---|---|
| A0, A1, A2 | Sounds, script, words, sentence patterns, scripted role-plays | Try phrases with real people |
| B1 | Longer scripted scenes, listening, patterns | Talk with a real person every week |
| B2, C1 | Listening, reading, slang, registers, missions, checklists | Mostly real use of the language |

**A no-AI app cannot make someone an expert by itself.** It cannot hold a free
conversation or correct a new sentence. So from B1 the app gives real-world
missions ("call a friend and talk for 3 minutes about your day"), and a level
is complete only when the learner also reports those missions done.

Time: Cambridge's rough guide for English is about 180-200 guided hours to
reach A2 and 500-600 to reach B2. At 25 minutes a day that is about 150 hours a
year. The earlier goal "A2 in 3-4 months" is not realistic for Hindi or French
from zero. Malayalam, Telugu and Kannada should be faster for a Tamil speaker.
The app shows real progress and does not promise dates.

## 4. Goals, non-goals, anti-goals

Goals
- A person with zero knowledge can start at lesson 1 without help.
- A clear path A0 to C1 with a test at the end of each level.
- Speaking practice in every lesson.
- Nothing learned is forgotten: spaced review.

Non-goals (version 1)
- Free chat, "how do I say" for any sentence, live interpreter.
- Automatic pronunciation scoring or speech recognition.
- Accounts, friends, leaderboards, payments.

Anti-goals (the product fails if this happens)
- A phrasebook with quizzes that never makes the learner speak.
- Wrong content shown as if it were checked.
- The app says "wrong" to a sentence that is in fact right, with no way out.

## 5. Approaches considered

| Approach | Good | Bad |
|---|---|---|
| **A. PWA with content files** (chosen) | Free, offline, no server, scripts display well | Reminders are weak |
| B. Telegram bot with fixed rules | Good reminders, chat feel | Needs an always-on server, poor for scripts and practice screens |
| C. Native Android app | Best offline and reminders | Much more work |

A was chosen because the app needs no server once there is no AI.

## 6. Parts of the app

1. **Home / daily plan**: review (3 min), new lesson (12 min), role-play (5 min),
   recap (2 min). One button: "Start today".
2. **Lesson player**, with these exercise types:
   - Listen and repeat: play, record yourself, play both, rate yourself.
   - Meaning choice.
   - Build the sentence by tapping word tiles.
   - Type the answer (Roman letters or native script).
   - Pattern drill: change one part of a sentence ("___-ge hogbeku").
   - Script: recognise and trace letters.
   - Role-play: a scripted scene with branches; pick or type each reply.
3. **Review**: spaced repetition with the FSRS method, using the `ts-fsrs`
   library (version 6, BSD-3 licence).
4. **Placement test**: multiple choice, gets harder or easier by answer.
5. **Level test**: 80% to pass, plus the level's real-world missions.
6. **Mistake journal**: every wrong answer, with the reason when we have one.
7. **Phrasebook**: search Tamil or English; shows formal, casual and slang.
8. **Slang lab**: register, safety level, region, freshness, short dialogue.
9. **Settings**: explanation language (Tamil / Tanglish / simple English),
   slang level (off / mild / full), dialect, voice speed, backup.

## 7. Checking answers without AI

- Before comparing: trim spaces, ignore punctuation and letter case, use one
  Unicode form (NFC).
- Each question has a list of accepted answers.
- Each question may list expected mistakes, each with a one-line Tamil reason.
- Any other answer: show the model answer and a button "I think mine is right".
  The app saves it to a list that a native speaker can check later.

## 8. Sound

- Version 1 uses the phone's built-in text-to-speech voice. It costs nothing.
  Note: that voice is itself made with AI by the phone's maker.
- A recorded audio file, when present, is used instead (friends can record).
- On first start the app tests which voices the phone has and says how to
  install a missing one.
- Voice recordings of the learner stay in memory and are thrown away.

## 9. Content

Content is JSON files in the repository, one folder per language and level.
Each line has: `native`, `ta_pron`, `roman`, `meaning_ta`, `meaning_en`,
`register`, `status`. Slang adds `safety`, `region`, `freshness`.

```json
{
  "id": "hi-a0-01-03",
  "native": "आपका नाम क्या है?",
  "ta_pron": "ஆப்கா நாம் க்யா ஹை?",
  "roman": "āpkā nām kyā hai?",
  "meaning_ta": "உங்கள் பெயர் என்ன?",
  "meaning_en": "What is your name?",
  "register": "neutral",
  "status": "ai_draft"
}
```

Rules
- Tamil-script marks: ² aspirated, ³ voiced, ⁴ voiced aspirated, (≈) for
  sounds Tamil does not have.
- Original dialogues only. No film lines or song lyrics.
- Offensive words: recognition only, clearly marked, never in drills.
- A check script fails the build when a field is missing or an id repeats.

Size of each language (targets): A0 10 lessons, A1 30, A2 40, B1 50, B2 50.
C1 is listening and reading packs plus missions. English starts from the
placement result, because the learner is already about B1.

## 10. Data and reminders

- Progress is stored on the phone (IndexedDB). Nothing is sent anywhere.
- A browser can delete stored data, so the app offers "Save backup" and
  "Restore backup", and reminds weekly.
- Daily reminder: the app creates a calendar file with a daily repeat, which the
  learner adds to the phone's calendar. No server needed.

## 11. Build order

Each step ends with something usable, and waits for an OK.

1. App engine (daily plan, lessons, review, mistake journal, A0 level test,
   settings, backup, reminder file) + Hindi A0 (10 lessons), published so it
   opens on the phone.
2. Hindi script trainer, phrasebook, slang lab.
3. Hindi A1, the placement test, and the English track.
4. Telugu, Kannada, Malayalam A0, using the Tamil bridge.
5. French A0, then Japanese (off by default).
6. Higher levels, language by language.

Hindi comes first so the "zero knowledge" path is tested early (our call).

## 12. Step 1 is done when

- On the Android phone, the app installs and opens with mobile data off.
- A person with no Hindi can finish lesson 1 without outside help.
- All exercise types above work, except script tracing (step 2).
- A missed item comes back in review on a later day.
- Backup and restore work.
- The content check and the automated tests pass.
- The README lets a beginner run it on Windows.

## 13. Left to the builder

TypeScript with Vite, the UI layout, file names, the test tools, and the free
static host (check its current limits before choosing).
