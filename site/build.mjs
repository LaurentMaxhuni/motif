// Builds the static Motif marketing site into site/dist.
// Usage: node site/build.mjs (set SITE_URL to the public HTTPS origin for absolute metadata).
// Each file in site/pages starts with <!--page {"title": "...", "description": "...", "nav": "..."}-->
// and is wrapped in site/partials/layout.html. No dependencies.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const dist = join(here, 'dist')
const read = file => readFileSync(join(here, file), 'utf8')

const layout = read('partials/layout.html')
const header = read('partials/header.html')
const footer = read('partials/footer.html')
const sprite = read('partials/icons.svg')
const site = process.env.SITE_URL ? new URL(process.env.SITE_URL) : null
if (site && (site.protocol !== 'https:' || site.username || site.password || site.pathname !== '/' || site.search || site.hash)) {
  throw new Error('SITE_URL must be a public HTTPS origin.')
}

const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const shareImage = 'assets/img/campaign-1.webp'

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
cpSync(join(here, 'assets'), join(dist, 'assets'), { recursive: true })
cpSync(join(here, 'favicon.svg'), join(dist, 'favicon.svg'))

const pages = readdirSync(join(here, 'pages')).filter(name => name.endsWith('.html'))
for (const name of pages) {
  const source = read(join('pages', name))
  const match = source.match(/^<!--page (\{.*?\})-->\s*/s)
  if (!match) throw new Error(`${name}: missing <!--page {...}--> header`)
  const meta = JSON.parse(match[1])
  const content = source.slice(match[0].length)
  const nav = header.replace(/\{\{current:(\w+)\}\}/g, (_, key) => (key === meta.nav ? ' aria-current="page"' : ''))
  const is404 = name === '404.html'
  const route = name === 'index.html' ? './' : name
  const canonical = escapeHtml(site ? new URL(route, site).href : route)
  const searchMeta = is404
    ? '<meta name="robots" content="noindex">'
    : `<link rel="canonical" href="${canonical}">\n  <meta property="og:url" content="${canonical}">`
  const html = layout
    .replaceAll('{{title}}', () => escapeHtml(meta.title))
    .replaceAll('{{description}}', () => escapeHtml(meta.description))
    .replace('{{searchMeta}}', () => searchMeta)
    .replace('{{shareImage}}', site ? new URL(shareImage, site).href : shareImage)
    .replace('{{sprite}}', () => sprite)
    .replace('{{header}}', () => nav)
    .replace('{{content}}', () => content)
    .replace('{{footer}}', () => footer)
  // Static hosts may return this file at any depth of the URL path.
  const output = is404 ? html.replace(/\b(href|src|content)="((?:assets\/|favicon\.svg|[\w-]+\.html)[^"]*)"/g, '$1="/$2"') : html
  writeFileSync(join(dist, name), output)
  console.log(`built ${name}`)
}
