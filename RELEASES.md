# What each version changed

The Android release of a version carries this text: `.github/workflows/android.yml` reads the section under that
version's heading, so a release says in words what changed, not a list of commit subjects. Write a version's section
when its version is bumped — `node scripts/bump.mjs --notes "what it did"` — or write it here by hand, newest first.
If a version has no section here, the release falls back to its commits.

## 0.1.1

The quiz asks about the kanji that are mistaken for the one it shows, so a wrong answer is one the learner is likely
to make: a look-alike (持 beside 待) or a sound sister that shares a phonetic part (晴 beside 清). Those kanji are also
put next in the queue and counted in the log.

The card's pronunciations are three rows, one per language: the Mandarin, the Japanese readings with their share of
use, and the Middle Chinese reconstruction. A row with nothing in it takes no room, so a Chinese character shows the
Mandarin alone and a Japanese kanji shows its readings alone.

A Chinese character is not read aloud in Japanese any more: its readings come from KANJIDIC with no share of use, so
nothing Japanese is said of it (no voice, no readings row, no reading under a tile), and the question asks its meaning
and its Mandarin reading. A Japanese reading stays where a Japanese word actually reads it — 禾 カ of 禾本科 カホンか
is on its card and asked — and one no word uses is left out (麼 ビ).

When the question asked was the Mandarin reading, the card says the Mandarin aloud when it is revealed: 出 chū, not
でる.

The kanji is drawn on its own, its strokes behind a "show the strokes" button, and the stroke animation runs at the
pace of a hand rather than a flicker.

The bar's row is short, so a drawer off it lists every screen — learn, kanji, graph, reader, kana, progress, settings,
about — and closes on Esc or on the veil behind it.

A miss in the sentence quiz is answered with the pronunciation of the sentence: the pinyin of a Chinese line, the
romaji of a Japanese one, with a button to hear it and, for a Japanese line, the readings of the characters of the
sentence that are not learned yet.

Speech stays off during a quiz (it was reading the options aloud while they were being answered), and the next button
sits above the card rather than below it.

## 0.1.0

The first Android build published as a release: the apk is an asset of the release, tagged `v<version>+<commit>` so a
push and a hand-started run of the same commit land on one release, and signed with the repo's own key so a new apk
installs over the old one and keeps its progress. One version per push, bumped by `node scripts/bump.mjs`.
