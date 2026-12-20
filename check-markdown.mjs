// Run node check-markdown.mjs after editing the homepage or Markdown guide.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')
const html = read('index.html')
const md = read('index.md')
const raw = url => url.replace('github.com/benohanlon/ooda-harness/blob/', 'raw.githubusercontent.com/benohanlon/ooda-harness/')
const destinations = [...md.matchAll(/\]\((https:[^)]+)\)/g)].map(m => m[1])

assert.match(html, /rel="alternate" type="text\/markdown" href="https:\/\/sovereignharness\.io\/index\.md"/)
assert.match(html, /href="\.\/index\.md" type="text\/markdown"/)
const links = [...html.matchAll(/<a [^>]*href="(https:[^"]+)"/g)].map(m => m[1])
const catalogue = url => /\/(roles|skills)\/.*\.md$/.test(url)
const featured = [...new Set(links.filter(catalogue).map(raw))]
assert.ok(featured.length, 'Missing role and skill links')
assert.deepEqual(destinations.filter(catalogue), featured, 'Match the gallery and toolkit in order')
for (const url of links.filter(url => url.includes('/ooda-harness/blob/') || url.endsWith('#make-yours'))) {
  assert.ok(destinations.includes(url) || destinations.includes(raw(url)), 'Update Markdown link ' + url)
}
for (const [, text] of html.matchAll(/(?:<p class="pack-description">|<small>|<dd>)([^<]+)/g)) {
  assert.ok(md.includes(text.replaceAll('&amp;', '&')), 'Update Markdown copy for ' + text)
}
