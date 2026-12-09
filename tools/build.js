// Builds the site

import fs from 'node:fs/promises';
import path from 'node:path';
import { parseFrontMatter, countPlaceholders } from './lib/util.js';
import { renderMarkdown } from './lib/markdown.js';
import { loadProjects } from './lib/github.js';
import * as T from './lib/templates.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const args = new Set(process.argv.slice(2));
const PREVIEW = args.has('--preview');
const OUT = path.join(ROOT, PREVIEW ? '.preview' : 'docs');

const warnings = [];
const warn = (m) => warnings.push(m);
const started = performance.now();

const readJSON = async (p) => JSON.parse(await fs.readFile(path.join(ROOT, p), 'utf8'));
const exists = (p) => fs.access(p).then(() => true, () => false);

async function readContent(name) {
  const file = path.join(ROOT, 'content', name);
  if (!(await exists(file))) return { data: {}, html: '', raw: '' };
  const raw = await fs.readFile(file, 'utf8');
  const { data, body } = parseFrontMatter(raw);
  return { data, html: (await renderMarkdown(body)).html, raw };
}

async function write(urlPath, html) {
  const rel = urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath;
  const file = path.join(OUT, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, html);
}

// load

const site = await readJSON('content/site.json');
const css = minifyCSS(await fs.readFile(path.join(ROOT, 'assets/style.css'), 'utf8'));
const page = (opts) => T.layout(site, { css, ...opts });

const postFiles = (await fs.readdir(path.join(ROOT, 'posts'))).filter((f) => f.endsWith('.md'));
const placeholderFiles = [];

let posts = [];
for (const file of postFiles) {
  const raw = await fs.readFile(path.join(ROOT, 'posts', file), 'utf8');
  const { data, body } = parseFrontMatter(raw);
  const where = `posts/${file}`;
  if (!data.title) { warn(`${where}: missing "title" (skipped)`); continue; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date || '')) { warn(`${where}: "date" must look like 2026-12-09 (skipped)`); continue; }
  const draft = data.draft === true;
  if (draft && !PREVIEW) continue;
  const slug = data.slug || file.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
  const tags = (data.tags || []).map((t) => String(t).toLowerCase());
  for (const t of tags) if (!site.tags[t]) warn(`${where}: tag "${t}" is not listed in content/site.json "tags"`);
  if (countPlaceholders(raw)) placeholderFiles.push([where, countPlaceholders(raw)]);
  posts.push({ file, slug, url: `/blog/${slug}/`, title: data.title, date: data.date, tags, description: data.description || '', draft, body });
}
posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

const seen = new Map();
for (const p of posts) {
  if (seen.has(p.slug)) warn(`posts/${p.file}: same slug as posts/${seen.get(p.slug)} — set "slug:" in one of them`);
  seen.set(p.slug, p.file);
}

// output

if (!OUT.startsWith(ROOT + path.sep)) throw new Error(`refusing to clean ${OUT}`);
await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });
await fs.cp(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), {
  recursive: true,
  filter: (src) => !src.endsWith('style.css') && !src.endsWith('.gitkeep'),
});
await fs.writeFile(path.join(OUT, '.nojekyll'), '');
if (site.cname && !PREVIEW) await fs.writeFile(path.join(OUT, 'CNAME'), site.cname + '\n');

// posts
for (let i = 0; i < posts.length; i++) {
  const post = posts[i];
  const { html, headings } = await renderMarkdown(post.body);
  await write(post.url, page({
    path: post.url,
    title: post.title,
    description: post.description,
    type: 'article',
    body: T.postPage(site, { post, html, headings, newer: posts[i - 1], older: posts[i + 1] }),
  }));
}

// tag counts / tag pages
const tagMap = new Map();
for (const p of posts) for (const t of p.tags) tagMap.set(t, [...(tagMap.get(t) || []), p]);
const tagCounts = [...tagMap].map(([t, ps]) => [t, ps.length]).sort((a, b) => a[0].localeCompare(b[0]));
for (const [t, ps] of tagMap) {
  const url = `/blog/tags/${t}/`;
  await write(url, page({
    path: url,
    title: site.tags[t] || t,
    body: T.blogPage(site, { title: site.tags[t] || t, posts: ps, tagCounts }),
  }));
}

// content pages
const content = {};
for (const name of ['home', 'blog', 'about', 'projects', '404']) {
  content[name] = await readContent(`${name}.md`);
  const n = countPlaceholders(content[name].raw);
  if (n) placeholderFiles.push([`content/${name}.md`, n]);
}

await write('/', page({
  path: '/',
  title: content.home.data.title || '',
  description: content.home.data.description,
  body: T.homePage(site, { intro: content.home.html, recent: posts.slice(0, site.recentCount), total: posts.length }),
}));

await write('/blog/', page({
  path: '/blog/',
  title: content.blog.data.title || 'blog',
  description: content.blog.data.description,
  body: T.blogPage(site, { title: content.blog.data.title || 'blog', intro: content.blog.html, posts, tagCounts }),
}));

await write('/about/', page({
  path: '/about/',
  title: content.about.data.title || 'about',
  description: content.about.data.description,
  body: T.simplePage({ title: content.about.data.title || 'about', html: content.about.html }),
}));

const projectsCfg = await readJSON('content/projects.json');
const repos = await loadProjects({
  root: ROOT,
  pinned: projectsCfg.pinned || [],
  defaultOwner: site.github,
  refresh: args.has('--refresh'),
  offline: PREVIEW,
  warn,
});
if (!repos.length) warn('projects: no repos pinned yet (content/projects.json)');
await write('/projects/', page({
  path: '/projects/',
  title: content.projects.data.title || 'projects',
  description: content.projects.data.description,
  body: T.projectsPage(site, { title: content.projects.data.title || 'projects', intro: content.projects.html, repos }),
}));

await write('/404.html', page({
  path: '/404.html',
  title: content['404'].data.title || '404',
  body: T.simplePage({ title: content['404'].data.title || '404', html: content['404'].html }),
}));

// sitemap
if (!PREVIEW) {
  const base = site.url.replace(/\/$/, '');
  const urls = ['/', '/blog/', '/about/', '/projects/', ...posts.map((p) => p.url), ...[...tagMap.keys()].map((t) => `/blog/tags/${t}/`)];
  await fs.writeFile(path.join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  await fs.writeFile(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
}

// report

const ms = Math.round(performance.now() - started);
const drafts = posts.filter((p) => p.draft).length;
console.log(`built ${posts.length} post(s)${drafts ? ` (${drafts} draft)` : ''}, ${tagMap.size} tag(s), ${repos.length} project(s) -> ${path.relative(ROOT, OUT)}/ in ${ms}ms`);
if (placeholderFiles.length) {
  console.log(`\nstill to write ({{write: ...}} placeholders):`);
  for (const [f, n] of placeholderFiles) console.log(`  ${f}  (${n})`);
}
if (warnings.length) {
  console.log('\nwarnings:');
  for (const w of warnings) console.log(`  ${w}`);
}

function minifyCSS(s) {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}
