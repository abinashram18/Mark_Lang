# Quick round, advanced lessons and recorded voice

Asked for on 27 December 2026: "go for it", lessons up to advanced in each language, and a
more native voice for the buddy.

## Quick round
- **Line is wrong:** a button on every line card. It opens the phone's share sheet with the
  language, line id, sentence and meaning. No address is stored in the app.
- **Say it faster:** pick a topic, speak 90, then 60, then 45 seconds, play the three back.
- **Hear and type:** hear a line from a lesson already done and type it, in the script or in
  Latin letters.
- **I can do this:** ticks per level, kept on the phone and in the backup, with a share button.
- **Rest day:** Home says when a rest day is saved.
- **Icon shortcuts:** How do I say, Show and reply, Today.

## Advanced lessons
- B1, B2 and C1, ten lessons each, ten sentences each, for all eight languages.
- The same plan in every language: a conversation (role-play), four longer sentences and a
  speaking task of 90 to 150 seconds.
- Lessons alone do not give the hours that C1 needs. The app says nothing that promises it.
- All new text is an AI draft, shown as "Not verified".

## Recorded voice
- Sound files made once, on the build machine, with an open voice model. The app runs no AI.
- One file per sentence in `public/voice/<lang>/<key>.m4a`; the key is made from the text.
  Order of choice: a friend's recording, the built-in file, the phone's voice.
- Not downloaded at install. A file is kept after its first use, and **Me** can save a whole
  language for offline use.
- Model downloads need `huggingface.co`. Only models whose licence allows public use.
