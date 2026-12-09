// HTML templates, every page goes through layout()

import { esc, renderPlaceholders } from './util.js';

const plain = (s = '') => String(s).replace(/\{\{\s*write:\s*([\s\S]*?)\s*\}\}/g, '[$1]');
const text = (s = '') => renderPlaceholders(esc(s));

const FONT_PRELOADS = ['iosevka-aile-400-normal', 'iosevka-400-normal', 'iosevka-700-normal'];

export function layout(site, { path, title, description, body, css, type = 'website' }) {
  const fullTitle = title ? `${site.title}${site.titleSeparator}${plain(title)}` : site.title;
  const desc = plain(description || site.description || '');
  const url = site.url.replace(/\/$/, '') + path;

  const nav = site.nav
    .map((n) => {
      const current = n.href !== '/' && path.startsWith(n.href);
      return `<a href="${esc(n.href)}"${current ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`;
    })
    .join('\n        ');

  const footerLinks = site.footer
    .map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`)
    .join('\n        ');

  return `<!doctype html>
<html lang="${esc(site.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">\n` : ''}<link rel="canonical" href="${esc(url)}">
<meta property="og:title" content="${esc(plain(title) || site.title)}">
<meta property="og:type" content="${type}">
<meta property="og:url" content="${esc(url)}">
${desc ? `<meta property="og:description" content="${esc(desc)}">\n` : ''}<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#33455a">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
${FONT_PRELOADS.map((f) => `<link rel="preload" href="/assets/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('\n')}
<style>${css}</style>
</head>
<body>
<a class="skip" href="#main">${esc(site.labels.skip)}</a>
<header class="site-header" id="top">
  <div class="wrap">
    <span><a class="brand" href="/">${esc(site.title)}</a>${site.tagline ? `<span class="tagline">; ${text(site.tagline)}</span>` : ''}</span>
    <nav class="site-nav" aria-label="main">
        ${nav}
    </nav>
  </div>
</header>
<main id="main" class="wrap">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <span>&copy; ${new Date().getFullYear()} ${esc(site.title)}</span>
    <nav aria-label="footer">
        ${footerLinks}
    </nav>
  </div>
</footer>
</body>
</html>
`;
}

export function tagLinks(site, tags) {
  if (!tags?.length) return '';
  return `<span class="tags">${tags
    .map((t) => `<a href="/blog/tags/${esc(t)}/" title="${esc(site.tags[t] || t)}">${esc(t)}</a>`)
    .join('')}</span>`;
}

export function postList(site, posts) {
  if (!posts.length) return `<p class="muted mono">${esc(site.labels.noPosts)}</p>`;
  return `<ul class="posts">
${posts
  .map(
    (p) => `  <li><time datetime="${p.date}">${p.date}</time><a href="${p.url}">${text(p.title)}</a>${tagLinks(site, p.tags)}</li>`
  )
  .join('\n')}
</ul>`;
}

export function homePage(site, { intro, recent, total }) {
  return `${intro}
<h2>${esc(site.labels.recent)}</h2>
${postList(site, recent)}
${total > recent.length ? `<p class="more"><a href="/blog/">${esc(site.labels.allPosts)}</a></p>` : ''}`;
}

export function blogPage(site, { title, posts, tagCounts, intro = '' }) {
  const byYear = new Map();
  for (const p of posts) {
    const y = p.date.slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(p);
  }
  const tagLine = tagCounts.length
    ? `<p class="tag-index">${esc(site.labels.tags)}: ${tagCounts
        .map(([t, n]) => `<span class="tags"><a href="/blog/tags/${esc(t)}/" title="${esc(site.tags[t] || t)}">${esc(t)}</a></span> ${n}`)
        .join(' &middot; ')}</p>`
    : '';
  const years = [...byYear]
    .map(([y, ps]) => `<h2 class="year">${y}</h2>\n${postList(site, ps)}`)
    .join('\n');
  return `<h1>${text(title)}</h1>
${intro}
${tagLine}
${posts.length ? years : postList(site, [])}`;
}

export function postPage(site, { post, html, headings = [], newer, older }) {
  const navLink = (p, cls, label) =>
    p ? `<a class="${cls}" href="${p.url}"><span>${esc(label)}</span>${text(p.title)}</a>` : '';
  const toc = headings.length
    ? `<p class="sidebar-title">${esc(site.labels.contents)}</p>
    <ol class="toc">
${headings.map((h) => `      <li class="d${h.depth}"><a href="#${h.id}">${h.html}</a></li>`).join('\n')}
    </ol>`
    : '';
  return `<div class="post-layout">
<div class="post-main">
<article>
<header class="post-head">
  <h1>${text(post.title)}</h1>
  <div class="meta"><time datetime="${post.date}">${post.date}</time>${tagLinks(site, post.tags)}${post.draft ? '<span class="draft">draft</span>' : ''}</div>
</header>
${html}
</article>
${newer || older ? `<nav class="post-nav" aria-label="posts">
  ${navLink(older, 'prev', site.labels.older)}
  ${navLink(newer, 'next', site.labels.newer)}
</nav>` : ''}
</div>
<aside class="sidebar" aria-label="${esc(site.labels.contents)}">
  <div class="sidebar-inner">
    ${toc}
    <div class="sidebar-foot"><span class="progress" aria-hidden="true"></span><a href="#top">${esc(site.labels.top)}</a></div>
  </div>
</aside>
</div>
<script>${SIDEBAR_JS}</script>`;
}

// Post sidebar.Shown while scrolling, hidden ~1s after you stop (also shown on hover/focus)
// Highlights the section you're in and shows how far through the post you are
// JS disabled = side bar stays visible
const SIDEBAR_JS = `(()=>{
const bar=document.querySelector('.sidebar-inner');if(!bar)return;
document.documentElement.classList.add('js-sidebar');
const links=[...bar.querySelectorAll('.toc a')];
const heads=links.map(a=>document.getElementById(decodeURIComponent(a.hash.slice(1))));
const prog=bar.querySelector('.progress');
let t,raf=0;
function update(){raf=0;
const max=document.documentElement.scrollHeight-innerHeight;
prog.textContent=Math.round(max>0?Math.min(1,scrollY/max)*100:100)+'%';
let cur=-1;heads.forEach((h,i)=>{if(h&&h.getBoundingClientRect().top<innerHeight*.3)cur=i});
if(max>0&&scrollY>=max-2)cur=heads.length-1;
links.forEach((a,i)=>i===cur?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));}
addEventListener('scroll',()=>{bar.classList.add('show');clearTimeout(t);t=setTimeout(()=>bar.classList.remove('show'),1000);
if(!raf)raf=requestAnimationFrame(update)},{passive:true});
addEventListener('resize',update);update();})();`;

export function simplePage({ title, html }) {
  return `${title ? `<h1>${text(title)}</h1>\n` : ''}${html}`;
}

export function projectsPage(site, { title, intro, repos }) {
  const items = repos
    .map((r) => {
      const meta = [
        r.language
          ? `<span><span class="lang-dot"${r.color ? ` style="--c:${esc(r.color)}"` : ''}></span>${esc(r.language)}</span>`
          : '',
        r.updated ? `<span>${esc(site.labels.updated)} ${esc(r.updated)}</span>` : '',
        r.homepage ? `<a href="${esc(r.homepage)}">${esc(r.homepage.replace(/^https?:\/\//, ''))}</a>` : '',
        r.archived ? `<span>${esc(site.labels.archived)}</span>` : '',
      ].filter(Boolean);
      return `  <li>
    <div class="repo-head"><a href="${esc(r.url)}">${esc(r.name)}</a><span class="stars" title="stars">&#9733; ${r.stars}</span></div>
    ${r.description ? `<p>${text(r.description)}</p>` : ''}
    <div class="repo-meta">${meta.join('')}</div>
  </li>`;
    })
    .join('\n');
  return `<h1>${text(title)}</h1>
${intro}
${repos.length ? `<ul class="repos">\n${items}\n</ul>` : ''}`;
}
