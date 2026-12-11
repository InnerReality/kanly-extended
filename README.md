# Kanly Extended.

This is a mostly vibe-coded extension of the excellent [Kanly](https://github.com/stared/kanly) with a more immersive approach for both JP Kanji and CN Hanzi done together. It is mainly out of a personal attempt to test if joint immersion works,  CN is mostly analytical in construction ( think english !)  while JP is classic SOV agglutinative (not so common among european languages but extremely common elsewhere, for instance my own native language tamil is diglossive and highly aggltuinative with SOV and it is a common style in Indic languages !) Also present are some middle chinese transcriptions which I added for fun given how those forms are stratified better in the JP readings as compared to modern CN ( a classic example,  herd and gentleman maintain the same phoneme in JP but not in standard mandarin CN.), a similar analogue exists for instance in Sanskrit where pronunciation continues to be fossilized in dravidian borrowings but has drifted semantically often in its indo european descendatns.   



It covers the jōyō kanji plus the characters of HSK 3.0 (levels 1 to 9) and Taiwan's TBCL list: 3,495 cards.

This uses  Tatoeba sentences, read aloud by the device's or the browser's voice (Chrome's Google voice where the device has none). 






## Install on a phone or a Mac

### Install the web app (Android, iPhone, iPad, Mac)

1. Fork the site online. On GitHub: Settings → Pages → Source: **GitHub Actions**. The workflow in `.github/workflows/pages.yml` builds and publishes it on every push to `main`. The site is then at `https://<user>.github.io/<repo>/`.
2. Open that address and install it. It works offline afterwards.
   - **Android (Chrome):** menu ⋮ → **Install app** (or **Add to Home screen**).
   - **iPhone and iPad (Safari):** Share → **Add to Home Screen**.
   - **Mac (Safari, macOS 14 Sonoma or later):** File → **Add to Dock**. In Chrome: menu ⋮ → Cast, save and share → **Install page as app**.


### Android

The workflow `.github/workflows/android.yml` builds the Android app on GitHub's machines on every push to `main`

1. On github.com, open the repository → **Actions** → **android**. Wait for the latest run to show a green tick (about 5 minutes,  to start one by hand: **Run workflow**).
2. Every build is published as a release, tagged `v<version>+<commit>`: open the repository → **Releases** → the newest one, and download **app-debug.apk** from its Assets. Its notes say what changed since the release before it.
3. Every push carries its own version: `node scripts/bump.mjs` before the push (a fix), `--minor` for a feature, `--major` for a break. It bumps package.json and commits it as `version <number>`, so no two releases share a number.
4. The release is a list of what changed: `node scripts/bump.mjs --notes "what the version did"` writes a section under the new version's heading in `RELEASES.md` (newest first) and commits it with package.json, and the workflow publishes that section as the release's notes. Each section is one line saying what the version was about, then a `- ` bullet per change. A version with no section falls back to its commits since the last release.
4. Put the .apk on the phone (download it there, or copy it over), tap it, and allow your browser or Files app to **install unknown apps** when asked. Then **Install**.

 Read aloud uses the phone's own speech engine (Settings → Accessibility → Text-to-speech),  add Japanese and Chinese voices there to hear them offline.



| Source | Used for | License |
|---|---|---|
| [Kanly](https://github.com/stared/kanly) by Piotr Migdał | the app, its memory model, card content (part trees, keywords, stories) | MIT (code), CC BY-SA (data) |
| [Tatoeba](https://tatoeba.org) | example sentences, via the npm packages [tatoeba-sentence-pairs-in-mandarin-chinese-english](https://github.com/leonsilicon/tatoeba-sentence-pairs-in-mandarin-chinese-english) and [@johnmorrisdotca/jisho](https://www.npmjs.com/package/@johnmorrisdotca/jisho) (Japanese sentences as linked by EDRDG's JMdict_e_examp, with their authors) | [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/); each sentence's number and authors are in `src/data/tatoeba.json` |
| [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project) and [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html), Electronic Dictionary Research and Development Group | readings, meanings, Japanese words | [CC BY-SA 4.0](https://www.edrdg.org/edrdg/licence.html) |
| [KanjiVG](https://kanjivg.tagaini.net) by Ulrich Apel and contributors | parts, stroke order | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| [CJKVI IDS](https://github.com/cjkvi/cjkvi-ids), from the [CHISE](http://www.chise.org) IDS database | parts of characters beyond KanjiVG | GPLv2 |
| [CC-CEDICT](https://cc-cedict.org/wiki/) (MDBG), via [cedict-json](https://github.com/matt-tingen/cedict-json) | Chinese words, pinyin, glosses | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [OpenCC](https://github.com/BYVoid/OpenCC) and [opencc-js](https://github.com/nk2028/opencc-js) | traditional, simplified and Japanese forms | Apache 2.0 |
| [HSK 3.0](https://github.com/harukicoder/hsk30) character list | HSK levels | MIT |
| [TBCL](https://coct.naer.edu.tw/), National Academy for Educational Research (Taiwan), via the [tocfl](https://crates.io/crates/tocfl) crate | Taiwan's character list | as published by NAER |
| [kanji-lists](https://github.com/ffe4/kanji-lists) | the jōyō list | MIT |
| [wordfreq](https://github.com/rspeer/wordfreq) by Robyn Speer | how often kanji are written in Japanese (`kanji.json` freq), and how often characters are written in Chinese (`zhfreq.json`, `scripts/build_zhfreq.py`) | code Apache 2.0, data CC BY-SA 4.0 |
| [tshet-uinh](https://github.com/nk2028/tshet-uinh-js) and [tshet-uinh-examples](https://github.com/nk2028/tshet-uinh-examples) (nk2028), from the Qieyun and Guangyun | Middle Chinese positions, fanqie and glosses | MIT |
| William H. Baxter, *A Handbook of Old Chinese Phonology* (1992) | the Middle Chinese transcription | the system as used by tshet-uinh-examples |
| [Capacitor](https://capacitorjs.com) and [@capacitor-community/text-to-speech](https://github.com/capacitor-community/text-to-speech) | the Android and iOS app, and its read-aloud | MIT |
| [pinyin-pro](https://github.com/zh-lx/pinyin-pro), [kuromoji.js](https://github.com/takuyaa/kuromoji.js), [WanaKana](https://github.com/WaniKani/WanaKana) | pinyin and romaji of the sentences | MIT, Apache 2.0, MIT |
| Noto Sans/Serif JP, Klee One, Zen Maru Gothic, Yomogi, Yuji Syuku ([Google Fonts](https://fonts.google.com)) | the typefaces of a card | [SIL OFL 1.1](https://openfontlicense.org) |

Code is MIT, as Kanly's. Data derived from the sources above keeps their licenses (CC BY-SA where any CC BY-SA source went into it).
