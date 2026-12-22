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
  const source = await readFile(path.join(dist, page), 'utf8')
  const search = source.match(
    /<script[^>]*id="search-posts-data"[^>]*>([\s\S]*?)<\/script>/i,
  )
  const urls = search
    ? JSON.parse(search[1])
        .map(post => post.image)
        .filter(Boolean)
    : []
  const html = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  for (const match of html.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
    urls.push(match[1])
  }
  for (const src of urls) {
    const url = new URL(src.replaceAll('&amp;', '&'), `${origin}/${page}`)
    if (url.origin !== origin) continue
    if (!url.search || url.searchParams.has('v')) {
      assert.match(
        url.search,
        /^\?v=[a-f0-9]{12}$/,
        `${page}: unversioned image ${src}`,
      )
    }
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
