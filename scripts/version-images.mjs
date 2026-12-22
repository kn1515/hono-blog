import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

// Run after SSG and static copying so cards, search JSON, MDX, OG and RSS
// all use the same cache key, including images served from public/.
const files = await readdir('dist', { recursive: true })
const versions = new Map()
for (const file of files) {
  if (!/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(file)) continue
  const bytes = await readFile(path.join('dist', file))
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  versions.set(`/${file.split(path.sep).join('/')}`, hash)
}

const imageUrl =
  /(["'])(https:\/\/www\.ponnlog\.com)?(\/(?:posts|static)\/[^"'?#<>]+?\.(?:png|jpe?g|gif|webp|svg|avif))(?:\?v=[\da-f]+)?(?=\1)/gi
for (const file of files) {
  if (!/\.(html|xml)$/.test(file)) continue
  const output = path.join('dist', file)
  const source = await readFile(output, 'utf8')
  const updated = source.replace(imageUrl, (original, quote, origin, url) => {
    const version = versions.get(decodeURI(url))
    return version ? `${quote}${origin ?? ''}${url}?v=${version}` : original
  })
  if (source !== updated) await writeFile(output, updated)
}
