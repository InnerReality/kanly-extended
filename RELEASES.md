# What each version changed

The Android release of a version carries this text: `.github/workflows/android.yml` reads the section under that
version's heading, so a release is a list of what changed, in words, not a list of commit subjects. Each section is one
line saying what the version was about, then a `- ` bullet per change. Write a version's section when its version is
bumped — `node scripts/bump.mjs --notes "what it did"` — or write it here by hand, newest first. If a version has no
section here, the release falls back to its commits.

## 0.2.22

A kanji asked in reverse is held out of the stream for 5-8 questions, so the same answer kanji is not asked twice running in a reversed quiz. Forward questions set no hold; every question answered counts the hold down. The hold gives way when the held card is the learner's only one, so the stream never goes quiet.

## 0.2.21

- The quiz's direction is now drawn once per kanji instead of per stage, so a whole quiz is forward or reversed: a forward question of a kanji never sits beside a reversed question of the same kanji.

## 0.2.20

Settings now travel with the .kanly export, so an import restores them. The question's direction is drawn per stage instead of per question, so the reversed quiz no longer asks for the same character twice running.

## 0.2.19

questions ask either way as set in settings: the character and its meaning or reading, or the reverse

- a Question direction row in settings: character first (as the app came with), English first (the meaning, the pinyin or the readings shown and the character asked among four), or random per question
- the reversed question draws the same option pools, so no two offered characters read alike and the right one is the one the prompt shows
- not sure marks the right character and says it aloud, as at a forward question

## 0.2.18

a word question's kanji are measured against the room and pulled in when they run wide, so a four-kanji word (the Chinese for golf ball) fits a phone's screen

## 0.2.17

the export on the installed app now writes the file as UTF-8 (the missing encoding made the plugin write damaged bytes) and reads it back to confirm before saying it is saved; a damaged file is removed and the browser download takes its place, so the exported .kanly can be imported again

## 0.2.16

the data screen now says where the export file is written (Documents folder on the app, download folder in a browser) and that import reads any file; a .kanly file that fails to unpack is told it looks damaged and should be exported again

## 0.2.15

- the import on the installed app could not select the exported .kanly file on Android: the picker was filtered to .json only, because .kanly has no registered MIME type, so Capacitor dropped it; the import now offers every file and checks the content itself
- the file input is kept present but out of sight, so its label opens the chooser on any platform

## 0.2.14

- each kanji of a Chinese word opens its own card: the word looks like a word but clicks like kanji, so clicking one kanji no longer lights the whole word before its description opens
- a kanji opened from a Chinese word says the Mandarin, not the Japanese; the word's own reading still says the whole word when clicked
- a Traditional/Simplified toggle for the Chinese word and sentence quiz: traditional, simplified, or each question at random, chosen in Settings
- simplified kanji stand on their traditional card, so a simplified question still opens the right description

## 0.2.13

Version 0.2.13 — the .apk build's lockfile, regenerated.

- The run for 0.2.12 failed at "pnpm install --frozen-lockfile": the lockfile had been regenerated with pnpm 9, which
  dropped the packageManagerDependencies and the @pnpm/exe entries pnpm 12 expects.
- Regenerated with pnpm 12.14.0, so @capacitor/filesystem is recorded against @capacitor/core 8.6.3 and the lockfile
  passes --frozen-lockfile; the export to the Documents folder and the copy button are unchanged.

## 0.2.12

Version 0.2.12 — the export writes where it outlives the app, and its text can be copied.

- On the installed app the export writes the .kanly to the public Documents folder with @capacitor/filesystem, outside
  the app's own storage, so uninstalling the app leaves the file behind; a browser still downloads it to its download
  folder.
- A copy button puts the same progress text on the clipboard. When the clipboard is refused, or left unanswered the way
  an app WebView does, the text is selected after three seconds so it can be copied by hand, and the tab says so.
- What an export leaves behind is said as it is: the tab no longer claims a reinstall leaves the browser's progress
  behind, which an uninstall does not, and says the download may not appear inside the app.
- pnpm-lock.yaml carries the new dependency, so the workflow's pnpm install --frozen-lockfile still matches.

## 0.2.11

Version 0.2.11 — the Chinese level can be set again, the tasks 31, 32 and 33 done, and the probe's band widened.

- The Chinese level is set again in settings, beside the Japanese one: the level dialog offers the HSK buttons with the
  count of characters each meets, and the level row reads "about 630 kanji by meaning, 0 by reading, ± 400 on 0 answers,
  HSK 2" after choosing HSK 2.
- Every kanji of a Mandarin word opens its own card (task 32): each character of the word, and of its Japanese
  counterpart, is a button where the character has a card and plain where it has none.
- The Japanese word's answer uses the template the Mandarin word's answer uses (task 33): the same header row, the same
  ruby on the word, the Chinese word beside it, the gloss with a literal tagged.
- The progress is said once (task 31): the settings' progress row and the progress tab held the same figures, so the
  settings now only link, and the counts and the reset stand on the progress tab with the two charts moved into it from
  the about tab. Export, import and history are the data tab of their own, listed in the drawer.
- The about tab's writeup is rewritten for this fork: the jōyō kanji with the HSK 3.0 and TBCL characters taught
  together, kana or pinyin asked in the quiz, words and sentences in review, and a footer saying where the progress
  lives and crediting Kanly and this fork's source.
- The probe's band is widened a quarter when it holds nothing to ask, and no further: past a quarter the band would
  reach into another level's characters too much, so an empty neighbourhood yields no probe.
- The next button's row keeps 10 px above the card (task 21). Measured with puppeteer at six phone sizes, the only
  contact was that row against the card's rank and share; the readings were already 24 px above the strokes button.
  Screenshots are not possible in this harness, so this is measured geometry, not a look at the screen.

## 0.2.10

The Chinese prior is fitted from every answer, whichever script it was asked in: a Chinese native who has set the practice language to Japanese only still stands at an HSK level, and no probe is drawn in the script they turned off, so the Japanese practice is the second-hand evidence that moves the Chinese edge.

- `src/levels.ts`: `pZh`, `pMean`, `pOf`, `fresh`, `fitAll` and `spread` no longer gate on `s.zh`. `fitAll` always fits `zm` from the answers, and `zStart` puts "none yet" four blurs below the front of the Chinese order, so nothing is assumed known in Chinese and the frontier is moved up by the answers from there. `pMean` takes the Chinese edge as a number, since both frontiers always stand.
- `src/probe.ts`: no Chinese probe is drawn where Mandarin is not asked (`lang() === 'jp'`), and no Japanese probe where Japanese is not asked — the question would be asked in the script the learner turned off. The Chinese edge is still fitted from the answers in the other script.
- `src/Learn.tsx`: the first screen shows both level columns whatever script is chosen, so a Chinese native can state an HSK level while practising Japanese only.
- `src/lang.ts`: the doc now says what the setting governs (what is asked and shown) and what it does not (what is known).
- Tests: 86 pass, 1 skipped. The four assertions that read "no Chinese level ⇒ nothing known in Chinese" now say the frontier stands below the order, and two new tests check that answers move the Chinese edge whatever script they came in, and that a probe is drawn only in the script asked.

## 0.2.9

One fix found while checking the last four: a word that stands twice in a character's words is shown once.

- The Chinese words of a character are listed once each: 方 stood 地方 twice and 分 stood 分子 twice, each with another reading, so React warned about two rows under one key and could drop one; the first of each is the row shown.

## 0.2.8

Four fixes from the list: the readings' room, the Mandarin readings, the kana practice, and 万 beside 方.

- The romaji of a Japanese reading stands below it; where a row of readings wraps to a second line, the lines now stand far enough apart that the romaji of the first no longer lies on the second (分 and 生 both wrap).
- Every Mandarin reading of a character is shown, not only the first: 行 shows háng, héng and xíng, each its own button, the first still labelled Mandarin and the rest saying which reading they are.
- A setting, Kana practice, skips the kana asked between characters: with it off the stream asks only kanji and hanzi, while the table of kana stays where it is offered.
- 万 is listed under look-alikes on 方's card, and 方 under 万's: the two are written alike though neither is the other with a part changed, so the parts did not find them.

## 0.2.7

The Mandarin side, measured by how often characters are written.

- The Chinese frequency order: scripts/build_zhfreq.py sums wordfreq's word weights per character (subtitles, web, news, books, Wikipedia), a character counted wherever it occurs, and writes src/data/zhfreq.json — the same measure as the Japanese freq, on the Chinese side, looked up under each card's simplified form (駅 as 驿). hanzi.ts exports ZORD, the characters most used first, and zRankOf.
- The Mandarin frontier is a position in that order, not an HSK level: the level picked on the first screen says how many characters the learner has met, so HSK 3 stands the frontier at the 943rd most used character, and the answers and probes move it.
- Each answer's likelihood is the joint chance the meaning was known in either language, so an answer that contradicts the Japanese estimate moves the frontier as much as one that agrees, and neither language is credited twice for the same character.
- freq is divided by its total, so a share of what is known cannot pass one: the 中 share no longer reads 102% after a few correct answers.
- wordfreq is named in the README's sources table for the Chinese frequency as well.

## 0.2.6

the prior over two languages at once, the reading counted for each apart, and the word question's gate

- The meaning of a kanji known is now the join of two priors — the Japanese course level and the Chinese HSK level —
  p(known) = 1 − (1 − p_jp)(1 − p_cn), so a learner who knows Chinese is no longer overestimated by the Japanese one.
- The Chinese prior stands on HSK levels, not on frequency ranks: the two disagree (264 of the 943 most used characters
  stand above HSK 3), and a character outside the lists is never credited, while one half a level above is met in the
  words of the level below.
- The update is a grid over the Chinese edge (0…10 in quarter levels), fitted rather than iterated: the Japanese
  posterior given the Chinese edge, then the Chinese edge given the Japanese meaning estimate, each answer weighted by
  how much the other prior does not explain it, so neither language is credited twice.
- A Japanese reading is never lifted by Chinese knowledge; the reading of each language is counted apart, the Mandarin
  one from the card's own memory of the pinyin once it has been asked.
- The speaker figure in the bar carries the two readings beside it, each with its language symbol (日, 中) and its own
  tooltip; the About coverage chart marks the meaning, the Japanese reading and the Mandarin reading.
- The probes test the two priors alternately — an odd sample of Chinese, an even of Japanese — and a Chinese probe
  makes no card: it moves the Chinese edge instead of teaching a kanji.
- A kanji is asked through a word when its meaning's memory has reached a day, where the whole card had to be day-old;
  a reading answered wrong at the card's last question goes back to the kanji itself, and word questions are more of
  the stream than they were.
- A sentence stands where a word would have stood, so the sentence quiz is asked more often than it was.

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
