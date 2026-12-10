// One version per push: package.json's version is what a release is tagged with (.github/workflows/android.yml), so a
// push that leaves it alone lands on a release of the number before it, and the releases look alike. Bumped before
// the push, as its own commit: node scripts/bump.mjs (a fix), --minor (a feature), --major (a break).
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const file = new URL('../package.json', import.meta.url)
const text = readFileSync(file, 'utf8')
const kind = ['--minor', '--major'].includes(process.argv[2]) ? process.argv[2].slice(2) : 'patch'
const m = /"version": "(\d+)\.(\d+)\.(\d+)"/.exec(text)
if (!m) throw new Error('package.json has no version to bump')
const [a, b, c] = m.slice(1).map(Number)
const next = kind === 'major' ? `${a + 1}.0.0` : kind === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`
writeFileSync(file, text.replace(m[0], `"version": "${next}"`))  // the file's own line endings and spacing left as they are
execFileSync('git', ['add', 'package.json'], { stdio: 'inherit' })
execFileSync('git', ['commit', '-m', `version ${next}`], { stdio: 'inherit' })
console.log(`version ${next}`)