import assert from 'node:assert/strict'
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const dist = path.resolve('dist')
const origin = 'https://www.ponnlog.com'
const files = await readdir(dist, { recursive: true })
const pages = files.filter(file => file.endsWith('.html'))
assert.ok(pages.length > 0, 'Build the blog before checking its images')

const missing = []
const images = new Set()
for (const page of pages) {
  // Ignore HTML strings inside inline scripts (e.g. the search overlay).
  const html = (await readFile(path.join(dist, page), 'utf8')).replace(
    /<script\b[^>]*>[\s\S]*?<\/script>/gi,
    '',
  )
  for (const match of html.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
    const url = new URL(match[1].replaceAll('&amp;', '&'), `${origin}/${page}`)
    if (url.origin !== origin) continue
    const file = path.join(dist, decodeURIComponent(url.pathname))
    images.add(url.pathname)
    const info = await stat(file).catch(() => null)
    if (!info?.isFile() || info.size === 0) {
      missing.push(`${page}: ${url.pathname}`)
    }
  }
}

assert.ok(images.size > 0, 'No local images found in the built pages')
assert.equal(missing.length, 0, `Missing built images:\n${missing.join('\n')}`)
console.log(
  `Checked ${images.size} local images across ${pages.length} built pages`,
)
