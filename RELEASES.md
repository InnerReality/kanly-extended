# What each version changed

The Android release of a version carries this text: `.github/workflows/android.yml` reads the section under that
version's heading, so a release is a list of what changed, in words, not a list of commit subjects. Each section is one
line saying what the version was about, then a `- ` bullet per change. Write a version's section when its version is
bumped — `node scripts/bump.mjs --notes "what it did"` — or write it here by hand, newest first. If a version has no
section here, the release falls back to its commits.

## 0.2.5

which script is asked — Japanese only, Chinese only, or both — the kanji read inside one of its own words, and the script's rows kept off the card

## 0.2.4

not sure in the sentence and typed word questions, the export saying where the file went, and the stroke button's room

## 0.2.3

probes between the revisions, and nothing said of them on the screen

## 0.2.2

- The romaji setting now governs every Japanese reading — the card's readings, the tooltip of a reading, the letters between a word's parts, a Japanese word's title, the lines on a card, and a sentence's quiz and description: where it is off, the reading stands in kana alone, and a search still answers romaji whether or not it is shown.
- The next button sits at the top right of the learn screen.
- On a phone the bar's own nav is dropped, since the drawer lists every screen, and its icons are enlarged.
- The level is now an interval, not a point: it is shown as "± n on k answers", and the queue aims below and above it, collapsing onto it as answers come in.

## 0.2.1

The next button in one place on every screen, and the repository holding only the app's own files.

- The next button was in the first row above the card on a new kanji and in the last row below it on a card asked
  again — centred there, and stuck to the bottom of a phone's window, so on a short screen it fell below the fold.
- A review's next, again and knew it now sit in the first row above the card, at its left: the same spot whatever the
  kanji, the screen and the phone.
- `dist`, `node_modules` and `package-lock.json` were never committed but were listed nowhere, so they showed up in
  every `git status`; they are ignored now, with the task list and its notes, which stay on the machine they were
  written on.

## 0.2.0

What a kanji is said aloud, what a miss is answered with, and a drawer of the screens the bar leaves out.

- When the question asked was the Mandarin reading, the card says the Mandarin aloud when it is revealed: 出 chū, not
  でる; the same for 時 shí.
- The kanji is said with the reading its card leads with, so 的 is テキ and not its rare own word マト (4.5% of use);
  本 ほん, 月 つき and 人 ひと are unchanged.
- A Japanese reading stays where a Japanese word reads it, so 禾 カ of 禾本科 is on its card and asked; a reading no
  word uses is left out (麼 ビ). The reading's memory and the fit are updated for such kanji too.
- A miss in the sentence quiz is answered with the pronunciation of the sentence: the pinyin of a Chinese line, the
  romaji of a Japanese one, heard on a button, with the readings of its unlearned characters.
- A drawer off the bar's left end lists every screen, including the ones the bar leaves out (progress, settings);
  picking one goes there, and Esc or the veil closes it.
- The Mandarin is one reading on the card (麼 má) instead of four boxes labelled Mandarin, the others in its title.
- `RELEASES.md` holds this text, and the workflow reads the section under a version's heading; the bump script writes
  it, and the section it wrote was overwritten by a second write of the file, now fixed.

## 0.1.1

Kanji that are mistaken for each other, the card's pronunciations by language, and a version per push.

- The quiz asks about the kanji mistaken for the one it shows — a look-alike (持 beside 待) or a sound sister sharing a
  phonetic part (晴 beside 清) — puts those kanji next in the queue, and counts the pairs in the log.
- The card's pronunciations are three rows, one per language: the Mandarin, the Japanese readings with their share of
  use, and the Middle Chinese reconstruction. A row with nothing in it takes no room.
- A Chinese character is not read in Japanese any more: its readings come from KANJIDIC with no share of use, so
  nothing Japanese is said of it, and the questions ask its meaning and its Mandarin reading.
- The kanji is drawn on its own, its strokes behind a "show the strokes" button, animated at the pace of a hand.
- One version per push, bumped by `node scripts/bump.mjs`, and a release tagged `v<version>+<commit>`.

## 0.1.0

The first Android build published as a release.

- The apk is an asset of the release, tagged `v<version>+<commit>`, so a push and a hand-started run of the same commit
  land on one release rather than two.
- The apk is signed with the repository's own key, so a new apk installs over the old one and keeps its progress.
- The workflow's actions were upgraded to their current majors.
