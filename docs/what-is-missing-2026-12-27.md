# What Mozhi still lacks

Checked on 27 December 2026. Nothing in this report is built yet.

**How I checked:** I used a web search tool to read app pages, store pages, company
blogs, studies and GitHub. Then I compared this with Mozhi's code and lesson files.
I did not install the other apps, and I did not search inside Google, Bing or the app
stores one by one. So this is not every app. What a company says about its own app is
its claim, not my test.

## The short answer

Mozhi has many ways to practise. Its weak side is what it practises **with**.

1. **Too few lessons for your goal.** Each language has 30 lessons with 360 sentences.
   Even at 30 minutes each, that is about 15 hours. For English, Cambridge gives about
   [180 to 200 study hours to reach A2 and 500 to 600 for B2](https://support.cambridgeenglish.org/hc/en-gb/articles/202838506-Guided-learning-hours),
   counted from zero. (A2 and B2 are steps on the European level scale.) The lessons are
   labelled A0 to A2, but they cannot take a new learner all the way to A2.
2. **No native speaker has checked the lessons.**
3. **The voice is the phone's voice.** Some rivals ship recorded or studio audio.
4. **Nothing tells you if you said it right.**

## What other apps offer now

| Who | What they offer | Can Mozhi do it without AI? |
|---|---|---|
| Duolingo | [Video calls with a character, short "mini-units", free answer explanations, avatar outfits](https://blog.duolingo.com/2026-year-in-review) | Calls no. Short units and explanations yes. |
| Google Translate | [AI conversation practice](https://support.google.com/translate/answer/16475590?hl=en) and [live translation in headphones](https://blog.google/products-and-platforms/products/search/gemini-capabilities-translation-upgrades). Tamil speakers were not on the practice list I read. | No |
| Speak, ELSA and others | [AI tutor](https://www.speak.com/), sound-by-sound pronunciation scores | No |
| Microsoft Reading Coach | [Pronunciation feedback and AI stories](https://techcommunity.microsoft.com/blog/educationblog/reading-coach-the-ai-powered-fluency-practice-tool-is-now-generally-available-in/4291953) | No |
| Angrezo (English, for India) | [Words turn green as you say them, studio voice, works offline, Tamil meanings, ₹499 a year](https://angrezo.com/) | Green words: not offline in a web app on Android |
| Hindi Pesalam (Hindi from Tamil) | [250 lines with a native voice, a flag button for mistakes](https://play.google.com/store/apps/details?id=com.futigo.hindi_pesalam) | Yes |
| Hinglish (English from Hindi) | [90-day plan, weekly test, speaking check](https://play.google.com/store/apps/details?id=com.cryosim.hinglish) | Plan and test yes. Check no. |
| "Learn Hindi through Tamil" | [About 550 sentences, over 1,000 words, favourites](https://play.google.com/store/apps/details?hl=en_US&id=com.agurchand.learnhindithroughtamil) | Yes |
| Pimsleur | [Hands-free driving mode, offline audio](https://www.pimsleur.com/pimsleur-faq) | Partly (see "screen off" below) |
| LingQ | [Read along with audio and video](https://www.lingq.com/blog/lingq-7) | Partly |
| HelloTalk, Tandem, Busuu | [Real people, voice rooms](https://www.hellotalk.com/en/features), [corrections from other learners](https://www.busuu.com/en/how-to/corrections) | No, these need a server and someone to watch for abuse |
| GitHub projects | [Open courses](https://github.com/kantord/LibreLingo), [learning from your own texts](https://github.com/LuteOrg/lute-v3), [voice commands like "slower"](https://github.com/ozerozdas/sprigo) | Partly |
| India government, Bhasha Sangam | [100+ sentences in 22 languages, sign language, tests, e-certificate](https://ciet.ncert.gov.in/bhasha) | Yes |

## What is missing in Mozhi

### First: trust and the main goal

| # | Feature | What you would see | Size |
|---|---|---|---|
| 1 | **"This line is wrong" button** | Tap it on any line. It shares the line with you by WhatsApp or mail. No server. | Small |
| 2 | **Recorded voice** | A clear voice that sounds the same on every phone. See the note below. | Medium |
| 3 | **B1 and B2 lessons** | Longer talk, opinions, stories, work. Start with one language. Drafts need a native check. | Very large |

**Note on number 2.** Friend voices already work. The other way is to make sound files
once with an open voice model and put them in the app. The app itself would still run no
AI. [Mithi v1](https://huggingface.co/Oomni/mithi-v1-edge) says it covers 11 Indian
languages, including your five and Indian English, under a free licence (Apache 2.0).
It has no German or French. I have not heard it. I also need your OK and access to
`huggingface.co`, which this session cannot reach by default.

### Next: better speaking practice, no AI needed

| # | Feature | What you would see | Size |
|---|---|---|---|
| 4 | **Say it again, faster** | Talk on one topic for 90, then 60, then 45 seconds. Play the three back. A [study](https://doi.org/10.1002/tesq.232) found shrinking time made speech faster, not more correct. | Small |
| 5 | **Hear and type** | Listen to a line and type it. Mozhi only has "see the meaning and type". | Small |
| 6 | **Numbers, money and time** | New prices and times every time, made by rules. | Medium |
| 7 | **Long listening** | Today a talk has 3 to 5 lines, and there are only 2 stories. | Medium |
| 8 | **More exam practice** | Today: IELTS shape and German A1. Add German A2 and B1, French, and TOEFL. TOEFL speaking is now ["listen and repeat" and a short interview](https://www.toefl-ibt.jp/test_takers/toefl_ibt/202601), which fits this app well. | Medium |
| 9 | **"I can do this" list** | Tick "I can ask the price". Get a picture to share when a level is done. | Small |
| 10 | **Place guides** | One page each for hospital, bank, house rent and interview. | Large |

### Last: phone comforts

| # | Feature | What you would see | Size |
|---|---|---|---|
| 11 | **Show the rest day** | Mozhi already forgives one missed day after 7 days in a row, but no screen says so. My last report wrongly said there was no rest day. | Small |
| 12 | **Icon shortcuts** | Press and hold the icon to open "How do I say?" directly. ([how](https://web.dev/articles/add-manifest)) | Small |
| 13 | **Listening with the screen off** | Play and pause from the lock screen. This probably needs number 2 first. | Medium |
| 14 | **Send text into Mozhi** | Share a sentence from WhatsApp and save it in My words. Android only. ([how](https://developer.mozilla.org/en-US/docs/Web/Manifest/share_target)) | Small |

Still open from the last report: all grammar tips on one page, noisy shop listening,
read the sign, and several voices in Sound Twins.

## Checking your speech

You asked about this before. Now I have a clearer answer. Chrome on Android
[cannot turn speech into text on the phone itself](https://caniuse.com/mdn-api_speechrecognition_processlocally)
for a web app. It can do it through an online service. That needs internet, and it is AI.
So the choice is:

- keep Mozhi as it is, with no check; or
- add an optional online check, switched off until you turn it on.

## Outside the app

| Area | What is missing |
|---|---|
| Play Store | The site can be wrapped as a small Android app. It costs [25 US dollars once](https://progressivewebapps.com/installation/app-stores). New personal accounts must first [test with 12 people for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465). |
| Apple App Store | 99 US dollars a year, and Apple [often rejects apps that are only a website](http://progressivewebapps.com/reference/faq). |
| Privacy page | None. Stores ask for one. |
| Feedback | No contact button for a normal user. |
| Usage numbers | None. You cannot see where people stop. This is the price of "no server". |
| Screen readers | Not tested for blind users. |
| Moving to a new phone | Only by saving a backup file by hand. |

## What I would not copy

- Ads and "energy" limits. People [complain about these](https://www.lingobright.com/news/duolingo-power-users-push-back-on-ai-first-changes-and-energy-system-wired-reports/).
- Online leagues. They need a server and accounts.
- A live translator. Google and Apple already do that.

## What Mozhi already does well

It is free, with no ads and no account. It works offline. It teaches several languages
from Tamil or English in one app. It has role-plays, friend voices, 3D buddies and the
show and reply board. It is not the only offline app with Tamil meanings, so do not
advertise it that way.

## Suggested order

1. **One quick round:** numbers 1, 4, 5, 9, 11 and 12.
2. **Voice:** number 2, tried first on one language so you can listen.
3. **Depth:** number 3, B1 lessons for the one language you care about most.

Before you share the app widely, ask a native speaker to check it (**Me → Checker mode**).
