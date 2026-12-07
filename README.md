# Assimil-Kanly

Japanese kanji and traditional Chinese hanzi learned together, on one card each: the traditional, simplified and Japanese forms; Mandarin, on'yomi, kun'yomi and Middle Chinese readings; words in both languages side by side; and example sentences. It is a fork of [Kanly](https://github.com/stared/kanly) and keeps Kanly's look, memory model and placement.

It covers the jōyō kanji plus the characters of HSK 3.0 (levels 1 to 9) and Taiwan's TBCL list: 3,495 cards.

This public version has Tatoeba sentences, read aloud by the device's or the browser's voice (Chrome's Google voice where the device has none). The author's own version adds lines and recordings from Assimil courses; those are copyrighted and are **not** in this repository (see [Private course material](#private-course-material)).

Not affiliated with Assimil, Kanly, Tatoeba or any source below.

## Put it on GitHub

1. Unzip the zip. Its contents are the repository: this README is at the top level.
2. On GitHub, create a new empty repository (no README, no .gitignore).
3. Upload the files, keeping the folders:
   - easiest: [GitHub Desktop](https://desktop.github.com): File → Add local repository → choose the unzipped folder → create a repository there → Publish repository;
   - or in a terminal: `git init && git add -A && git commit -m "First version" && git branch -M main && git remote add origin https://github.com/<user>/<repo>.git && git push -u origin main`;
   - the web page's "uploading an existing file" works too, but takes at most 100 files at a time, and hidden folders such as `.github` are easy to miss there.

## Run

Needs [Node.js](https://nodejs.org) 22+ and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm dev          # http://localhost:5201
pnpm test
pnpm build:app    # a static site in dist/, to be served from any folder
```

The built data is included in `src/data/`, so no Python is needed to run or build. To rebuild the data from the sources: `pnpm data` (Kanly's own step, needs [uv](https://docs.astral.sh/uv/)), then copy `data/zh-JPVariants-extra.txt` to `data/raw/zh/JPVariants-extra.txt`, put CC-CEDICT (`cedict.json`), OpenCC's `JPVariants.txt`, and the HSK and TBCL lists (`hsk30.tsv`, `tbcl.tsv`) in `data/raw/zh/`, and run in order:

```sh
uv run scripts/build_extra.py
uv run scripts/build_hanzi.py      # add the course folder as an argument to include private lines
node scripts/tidy.mjs
node scripts/build_mc.mjs
node scripts/build_sent.mjs <tatoeba-sentence-pairs sentences.json> <@johnmorrisdotca/jisho dist/data/examples>
```

Progress is kept in the browser only. Nothing is sent anywhere: Kanly's analytics are removed. To move progress to another device, use settings → "export, import and history": a `.kanly` file (or its text, pasted) that can be merged in or replace what is there, with an undo.

## Offline on a computer: no internet, no server

The app needs no internet. To run it from a folder:

- **Ready-made:** unzip `assimil-kanly-offline.zip` and double-click `index.html`. It opens in your browser (Chrome, Edge, Safari or Firefox) and works with the network off.
- **Build it yourself:** `pnpm install`, then `pnpm build:offline`. The `offline/` folder is the app: everything is in one `index.html`.

Progress stays in that browser, tied to the file. Keep the folder in one place, and export your progress before you move it or use another browser.

Read aloud uses a voice installed on the computer when there is one: on a Mac, Japanese and Chinese voices come with the system (System Settings → Accessibility → Spoken Content); on Windows, add them under Settings → Time & language → Speech. Chrome's Google voices need the internet, so without an installed voice, sentences are silent offline.

On a phone, a page opened from a folder doesn't work well. Install the web app instead (below): after the first visit it works offline too.

## Install on a phone or a Mac

### The simple way: install the web app (Android, iPhone, iPad, Mac)

1. Put the site online. On GitHub: Settings → Pages → Source: **GitHub Actions**. The workflow in `.github/workflows/pages.yml` builds and publishes it on every push to `main`. The site is then at `https://<user>.github.io/<repo>/`.
2. Open that address and install it. It works offline afterwards.
   - **Android (Chrome):** menu ⋮ → **Install app** (or **Add to Home screen**).
   - **iPhone and iPad (Safari):** Share → **Add to Home Screen**.
   - **Mac (Safari, macOS 14 Sonoma or later):** File → **Add to Dock**. In Chrome: menu ⋮ → Cast, save and share → **Install page as app**.

A GitHub Pages site is public even from a private repository, so publish only the public version this way.

### Android: the .apk, built for you by GitHub

The workflow `.github/workflows/android.yml` builds the Android app on GitHub's machines on every push to `main`; nothing needs installing on your computer.

1. On github.com, open the repository → **Actions** → **android**. Wait for the latest run to show a green tick (about 5 minutes; to start one by hand: **Run workflow**).
2. Open that run, and under **Artifacts** download **assimil-kanly-apk**: a zip holding `app-debug.apk`.
3. Put the .apk on the phone (download it there, or copy it over), tap it, and allow your browser or Files app to **install unknown apps** when asked. Then **Install**.

Every build is signed with the same key (`android-debug.keystore`, a debug key, fine for your own phones, not for the Play Store), so a newer .apk installs over the old one and keeps your progress. Read aloud uses the phone's own speech engine (Settings → Accessibility → Text-to-speech): add Japanese and Chinese voices there to hear them offline.

### iOS (and Android by hand) with Capacitor

Needs Android Studio for Android, and a Mac with Xcode for iOS ([Capacitor docs](https://capacitorjs.com/docs/getting-started)).

```sh
pnpm add -D @capacitor/ios@8    # Capacitor and its Android part are already set up (capacitor.config.json)
pnpm build:app
pnpm exec cap add android
pnpm exec cap add ios
pnpm exec cap sync              # after every new build:app
pnpm exec cap open android      # Android Studio: Run, or Build → Generate Signed Bundle / APK
pnpm exec cap open ios          # Xcode: pick a device and Run
```

The app's files, private ones included, are packed inside the app, so nothing needs to be online.

### A native Mac app with Tauri

Needs [Rust and the Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
pnpm add -D @tauri-apps/cli
pnpm exec tauri init       # frontend dist: ../dist   dev URL: http://localhost:5201   build command: pnpm build:app
pnpm exec tauri build      # the .app and .dmg are in src-tauri/target/release/bundle/
```

## Private course material

There is a separate private version of this repository with the author's Assimil lines and recordings, for personal use only. It is the same code with `src/data/private/`, `public/audio/` and a `src/data/hanzi.json` that links cards to course lines. It must stay in a **private** repository and is never published on GitHub Pages. Here those folders are in `.gitignore`, and the Pages workflow refuses to build if they are present.

## Sources and citations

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
| [wordfreq](https://github.com/rspeer/wordfreq) by Robyn Speer | word and character frequency | code Apache 2.0, data CC BY-SA 4.0 |
| [tshet-uinh](https://github.com/nk2028/tshet-uinh-js) and [tshet-uinh-examples](https://github.com/nk2028/tshet-uinh-examples) (nk2028), from the Qieyun and Guangyun | Middle Chinese positions, fanqie and glosses | MIT |
| William H. Baxter, *A Handbook of Old Chinese Phonology* (1992) | the Middle Chinese transcription | the system as used by tshet-uinh-examples |
| [Capacitor](https://capacitorjs.com) and [@capacitor-community/text-to-speech](https://github.com/capacitor-community/text-to-speech) | the Android and iOS app, and its read-aloud | MIT |
| [pinyin-pro](https://github.com/zh-lx/pinyin-pro), [kuromoji.js](https://github.com/takuyaa/kuromoji.js), [WanaKana](https://github.com/WaniKani/WanaKana) | pinyin and romaji of the sentences | MIT, Apache 2.0, MIT |
| Noto Sans/Serif JP, Klee One, Zen Maru Gothic, Yomogi, Yuji Syuku ([Google Fonts](https://fonts.google.com)) | the typefaces of a card | [SIL OFL 1.1](https://openfontlicense.org) |
| Assimil: *Japanese with Ease* vol. 1–2, *Chinese with Ease* vol. 1–2, *Writing Chinese with Ease* | the author's private course lines and audio (not included) | © Assimil, all rights reserved |

Code is MIT, as Kanly's. Data derived from the sources above keeps their licenses (CC BY-SA where any CC BY-SA source went into it).
