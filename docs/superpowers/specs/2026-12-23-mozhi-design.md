# Mozhi: design (no-AI app)

Date: 2026-12-23. Status: updated, waiting for approval.

## 1. Why

A person who does not know a language should be able to open Mozhi, enjoy
studying every day, and grow until they can **speak** it at an advanced level,
including in speaking exams such as IELTS (English) and Goethe (German).

First learner: Tamil native, reads Tamil script, English about B1, coding
beginner, mid-range Android phone and Windows laptop, 20-30 minutes a day.

## 2. Decisions

- Version 1 has **no AI inside**. No AI service, model, API key or server.
- One AI feature, the **AI speaking test**, is **visible but disabled** in the
  app, so it can be built later (section 6).
- AI helps **write the content files** while we build. Every item starts as
  `ai_draft` and shows a "Not verified" badge until a native speaker checks it.
- It is an **installable website** (PWA) that works offline after first load.
- Running cost target: Rs 0 a month. No payment card.
- **Playful** is a core requirement, not decoration.
- The learner picks a **base language** and a **target language**, and can
  change both at any time.

This replaces the earlier plan (Telegram bot + Claude API). The tutor prompt
("Part B") does not run in the app. It is the style guide for content.

## 3. Languages

| Base language (explanations and menus) | Target languages |
|---|---|
| Tamil | Hindi, English, Malayalam, Telugu, Kannada, German, French |
| English | Hindi, Tamil, Malayalam, Telugu, Kannada, German, French |

- Japanese stays a later add-on, off at start (our call).
- Two pickers sit at the top of the home screen: "I speak" and "I am learning".
- Progress belongs to the target language. Changing the base language changes
  only the explanations and menus, so nothing is lost.
- A course that has no lessons yet shows "Coming soon".
- Content is split: target lines are written once; explanations are written
  once for each base language. A new base language is a new set of
  explanation files, not an app rewrite.
- Pronunciation help follows the base: Tamil script for Tamil learners, simple
  Roman letters for English learners.
- Tamil-only helps ("this word is like Tamil ...") show only for Tamil base.

## 4. Fun and play

Mascot: **Kili** (கிளி), an original parrot. A parrot learns by speaking, like
the learner. Kili cheers, jokes, sulks a little when you skip a day, and never
mocks a mistake or an accent.

- **Journey map.** Each level is a road of stops (tea shop, auto stand, train,
  office). Finishing a stop stamps your "language passport".
- **A running story** per language, with the same funny characters and a small
  cliff-hanger at the end of each unit.
- **Games.** Every game must make the learner hear or say the language.
  - Auto Bargain: bring the fare down with the right polite lines.
  - Echo Beat: repeat the line before the timer ends, then compare.
  - Sound Twins: tell apart near sounds (kana / khana).
  - Tea Shop Rush: take orders as they arrive faster.
  - Slang Detective: guess what a new phrase means from a short scene.
- **Boss scene** at the end of each unit: a longer role-play with a goal.
- **Rewards:** daily streak with a "rest day" pass, points, badges, unlockable
  outfits for Kili. No lost lives, no punishment, no leaderboard.
- **Look:** bright colours, big buttons, short animations, small sounds.
  Sound can be muted and animation reduced. It must stay smooth on a
  mid-range phone.

```
+------------------------------------+
| I speak: Tamil  v  Learning: Hindi v|
|                                    |
|   (Kili)  "Tea first, verbs next!" |
|                                    |
|   Streak 5 days        120 points  |
|                                    |
|   [ START TODAY  - 20 min ]        |
|                                    |
|   o Greetings   (done, stamped)    |
|   o Tea shop    <- you are here    |
|   o Auto stand  (locked)           |
|   [Home] [Play] [Review] [Me]      |
+------------------------------------+
```

## 5. What Mozhi can and cannot do

| Level | What the app trains | What the learner also needs |
|---|---|---|
| A0, A1, A2 | Sounds, script, words, patterns, scripted role-plays | Try phrases with real people |
| B1 | Longer scenes, listening, speaking on a topic | A speaking partner every week |
| B2, C1 | Long talks, opinions, exam practice, listening, slang | A partner or teacher often, and mock exams with a person |

**A no-AI app cannot judge free speech.** It cannot hold an open conversation,
score pronunciation, or correct a new sentence. So Mozhi cannot promise that
anyone passes an exam easily. It can prepare the learner well: the exam format,
many practice tasks, timing, model answers, self-check lists, and tools for a
partner to act as examiner. From B1, a level is complete only when the learner
also reports the real-person missions done.

Time: advanced speaking from zero usually takes a few years at 25 minutes a
day, and less with more time. The app shows real progress and promises no date.

## 6. Speaking and exam training

Speaking ladder, used in every language:
1. Echo: repeat a line.
2. Swap: say the line with one part changed.
3. Reply: answer in a scripted scene without seeing the text.
4. Talk: speak on a topic for 30 seconds, then 1 minute, then 2 minutes.
5. Argue: give an opinion with reasons and answer follow-up questions.

For steps 4 and 5 the learner records, plays back, compares with a model
answer and ticks a checklist (did I pause too long, did I use linking words,
did I use past tense, and so on).

**Partner mode:** hand the phone to a friend or teacher. It shows them the
examiner's questions, the timer and a simple scoring sheet.

**AI speaking test (later, disabled now).** A card in the exam room reads
"AI speaking test - coming later". It is greyed out, cannot be started, and
sends nothing. When built, it would listen to a recorded answer and give
feedback. It will then need a small server to keep the AI key secret,
internet, payment per use, and the learner's permission to send their voice.
Its score would be a practice estimate, not an official one. To make this
easier later, each speaking task has an id, a level and a checklist, and each
recording is linked to its task.

Exam packs (original practice material, never copied from real papers; check
the official exam pages before writing each pack):
- **IELTS Speaking:** three parts, about 11-14 minutes; short questions, a cue
  card with 1 minute to prepare and up to 2 minutes to talk, then discussion.
  Checklists follow its four criteria: fluency and coherence, vocabulary,
  grammar, pronunciation.
- **Goethe-Zertifikat speaking** (German, A1 to C1): tasks in the shape of
  each level.
- **DELF speaking** (French): later.

## 7. Goals, non-goals, anti-goals

Goals
- A person with zero knowledge can start at lesson 1 without help.
- A clear path A0 to C1 with a test at the end of each level.
- Speaking practice in every lesson and every game.
- Fun enough that the learner wants to come back tomorrow.
- Nothing learned is forgotten: spaced review.

Non-goals (version 1)
- Free chat, "how do I say" for any sentence, live interpreter.
- Automatic pronunciation scoring or speech recognition.
- A working AI speaking test (only the disabled card).
- Accounts, friends online, leaderboards, chat with other learners, payments.
  These need a server and someone to watch for abuse.

Anti-goals (the product fails if this happens)
- Games that collect points but never make the learner speak.
- A phrasebook with quizzes and no speaking path.
- Wrong content shown as if it were checked.
- "Wrong!" for a sentence that is in fact right, with no way out.

## 8. Approaches considered

| Approach | Good | Bad |
|---|---|---|
| **A. PWA with content files** (chosen) | Free, offline, no server, shows all scripts, rich animation | Reminders are weak |
| B. Telegram bot with fixed rules | Good reminders, chat feel | Needs a server, very limited games and screens |
| C. Native Android app | Best offline and reminders | Much more work |

## 9. Parts of the app

1. **Home / daily plan:** review (3 min), lesson (12 min), game or role-play
   (5 min), recap (2 min).
2. **Lesson player:** listen and repeat with recording; meaning choice; word
   tiles; type the answer; pattern drill; script recognise and trace;
   scripted role-play with branches; topic talk.
3. **Games:** section 4.
4. **Review:** spaced repetition with the FSRS method, using the `ts-fsrs`
   library (version 6, BSD-3 licence).
5. **Placement test** (multiple choice, adapts) and **level tests** (80%).
6. **Mistake journal** with the reason when we have one.
7. **Phrasebook** (formal, casual, slang) and **slang lab** (register, safety,
   region, freshness).
8. **Exam room:** exam packs, partner mode, and the disabled AI speaking test.
9. **Listening Lab:** short original dialogues at slow and normal speed, with
   "what did they mean" and "catch the slang" questions. The text stays hidden
   until the learner answers.
10. **Speaking progress:** minutes spent recording speech, per day and week. If
    the learner agrees, the first talk on a topic is kept, and after 30 days
    they record it again and compare.
11. **I need it now:** tap a situation (auto, shop, doctor, lost) and get a
    phrase in big letters with a play button. Works offline.
12. **My words:** type a word or sentence heard outside, with its meaning, and
    it joins the review. Marked as the learner's own, not checked.
13. **Culture notes:** gestures, politeness, food, festivals and what is rude.
14. **Rescue lines:** "Please say it again", "Please speak slowly", "I did not
    understand". Taught in the first unit of every language.
15. **Checker mode:** for a native speaker. They open a lesson, mark each target
    line and explanation right or wrong, add a note, and may record the line in
    their own voice. They export one file and send it. An import script adds it
    to the repository and marks approved items as verified. Their voice is
    published with the app, so ask their permission first.
16. **Settings:** languages, slang level, dialect, voice speed, sound,
    animation, backup.

## 10. Checking answers without AI

- Before comparing: trim spaces, ignore punctuation and letter case, use one
  Unicode form (NFC).
- Each question has accepted answers and may list expected mistakes, each with
  a one-line reason in the base language.
- Any other answer: show the model answer and an "I think mine is right"
  button. It is saved to a list for a native speaker to check.

## 11. Sound

- The phone's built-in text-to-speech voice, free. That voice is itself made
  with AI by the phone's maker.
- A recorded audio file, when present, is used instead.
- At first start the app checks which voices the phone has and explains how to
  install a missing one.
- The learner's recordings are thrown away unless they choose to save or share
  one (for a teacher, or the 30-day comparison). Saved ones stay on the phone
  and can be deleted.

## 12. Content

JSON files in the repository. Target lines and base explanations are separate
and joined by `id`. A line counts as verified only when both parts are.

```json
// content/hi/a0/unit01.json  (target)
{"id": "hi-a0-01-03", "native": "आपका नाम क्या है?",
 "roman": "āpkā nām kyā hai?", "register": "neutral", "status": "ai_draft"}

// content/hi/a0/unit01.ta.json  (Tamil explanation)
{"id": "hi-a0-01-03", "pron": "ஆப்கா நாம் க்யா ஹை?",
 "meaning": "உங்கள் பெயர் என்ன?", "status": "ai_draft"}

// content/hi/a0/unit01.en.json  (English explanation)
{"id": "hi-a0-01-03", "pron": "AAP-kaa naam kyaa hai?",
 "meaning": "What is your name?", "status": "ai_draft"}
```

Rules
- Tamil-script marks: ² aspirated, ³ voiced, ⁴ voiced aspirated, (≈) for
  sounds Tamil does not have.
- Original dialogues only. No film lines or song lyrics.
- Offensive words: recognition only, clearly marked, never in drills or games.
- A check script fails the build on a missing field, a repeated id, or a
  target line with no explanation in a base language marked ready.

Size: per language about 10 lessons for A0, 30 for A1, 40 for A2, 50 for B1,
50 for B2, plus C1 talk and exam packs. That is about 180 lessons before C1,
and about 1,400 across eight target languages. This is a long job, built one
course at a time. Checking by native speakers is the slowest part.

## 13. Data and reminders

- Progress is stored on the phone (IndexedDB). Nothing is sent anywhere.
- A browser can delete stored data, so the app offers "Save backup" and
  "Restore backup", and reminds weekly.
- Daily reminder: the app creates a calendar file with a daily repeat, which the
  learner adds to the phone's calendar.

## 14. Build order

Each step ends with something usable, and waits for an OK.

1. App engine with the playful shell (Kili, journey map, streak, points),
   the exam room with the disabled AI card, both base languages and the runtime
   switcher, lessons, review, mistake journal, speaking progress, rescue lines,
   A0 level test, settings, backup, reminder file, two games (Echo Beat, Sound
   Twins), and Hindi A0 (10 lessons). Published to the phone.
2. Checker mode and Listening Lab, then the English course with the IELTS
   speaking pack, the placement test and partner mode.
3. German A0 and A1, with the first Goethe speaking pack.
4. Telugu, Kannada, Malayalam and Tamil A0.
5. French A0, script trainer, phrasebook, slang lab, "I need it now", My words,
   culture notes, more games.
6. Higher levels, language by language.
7. Only when you ask: the AI speaking test.

## 15. Step 1 is done when

- On the Android phone, the app installs and opens with mobile data off.
- A person with no Hindi can finish lesson 1 without outside help.
- Switching base language between Tamil and English changes all explanations
  and menus, and keeps progress.
- Both games work and make the learner hear or say Hindi.
- Lesson exercise types work: listen and repeat, meaning choice, word tiles,
  type the answer, pattern drill, role-play.
- A missed item comes back in review on a later day.
- The first Hindi unit teaches the rescue lines.
- Speaking minutes go up after recording, and the first self-introduction can
  be saved and played again.
- The AI speaking test card is visible, greyed out, and does nothing.
- Backup and restore work. Sound and animation can be turned off.
- The content check and automated tests pass.
- The README lets a beginner run it on Windows.

## 16. Left to the builder

TypeScript with Vite, screen layout details, art for Kili (original), file
names, test tools, and the free static host (check current limits first).
