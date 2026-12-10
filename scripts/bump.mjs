// One version per push, and its words with it.
//
// package.json's version is what an Android release is tagged with (.github/workflows/android.yml), so a push that
// leaves it alone lands on a release of the number before it and the releases look alike. Bumped before the push, as
// its own commit:
//
//   node scripts/bump.mjs                  a fix, 0.1.1 -> 0.1.2
//   node scripts/bump.mjs --minor          a feature, 0.1.2 -> 0.2.0
//   node scripts/bump.mjs --major          a break, 0.2.0 -> 1.0.0
//   node scripts/bump.mjs --notes "what it did"   and its words in RELEASES.md, which the release then carries
//
// --notes writes a section under the new version's heading (newest first) and commits it with package.json, so the
// release says what changed in prose instead of a list of commit subjects. Without --notes the release falls back to
// the commits since the last release.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const pkg = new URL('../package.json', import.meta.url)
const text = readFileSync(pkg, 'utf8')
const kind = ['--minor', '--major'].includes(process.argv[2]) ? process.argv[2].slice(2) : 'patch'
const m = /"version": "(\d+)\.(\d+)\.(\d+)"/.exec(text)
if (!m) throw new Error('package.json has no version to bump')
const [a, b, c] = m.slice(1).map(Number)
const next = kind === 'major' ? `${a + 1}.0.0` : kind === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`
writeFileSync(pkg, text.replace(m[0], `"version": "${next}"`))  // the file's own line endings and spacing left as they are

const at = process.argv.indexOf('--notes')
const words = at >= 0 ? process.argv[at + 1] : undefined
if (words !== undefined) {
  const releases = new URL('../RELEASES.md', import.meta.url)
  const body = readFileSync(releases, 'utf8')
  // the heading and the words above it, then the sections newest first: this one goes above them all
  const cut = body.indexOf('\n## ')
  const intro = cut >= 0 ? body.slice(0, cut + 1) : body  // no sections yet: everything written so far
  writeFileSync(releases, intro + `## ${next}\n\n${words.trim()}\n\n` + (cut >= 0 ? body.slice(cut + 1) : ''))
  writeFileSync(releases, body)
}
execFileSync('git', ['add', ...(words !== undefined ? ['package.json', 'RELEASES.md'] : ['package.json'])], { stdio: 'inherit' })
execFileSync('git', ['commit', '-m', `version ${next}`], { stdio: 'inherit' })
console.log(`version ${next}`)
