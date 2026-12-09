// Markdown -> HTML, with code highlighting done at build time
// (colours are CSS variables defined in assets/style.css, so no JS ships to readers)

import { Marked } from 'marked';
import { createHighlighter, createCssVariablesTheme, bundledLanguages } from 'shiki';
import { esc, slugify, renderPlaceholders } from './util.js';

const theme = createCssVariablesTheme({ name: 'css-vars', variablePrefix: '--shiki-', fontStyle: true });
let highlighterPromise;
const getHighlighter = () =>
  (highlighterPromise ??= createHighlighter({ themes: [theme], langs: [] }));

const langOf = (info) => (info || '').trim().split(/\s+/)[0].toLowerCase();

// Returns { html, headings } | headings (## and ###) feed the post sidebar
export async function renderMarkdown(src) {
  const hl = await getHighlighter();
  const marked = new Marked({ gfm: true });
  const usedIds = new Map();
  const headings = [];

  // Load only the languages this document uses
  const tokens = marked.lexer(src);
  const langs = new Set();
  marked.walkTokens(tokens, (t) => {
    if (t.type === 'code') langs.add(langOf(t.lang));
  });
  for (const l of langs) {
    if (l && l in bundledLanguages && !hl.getLoadedLanguages().includes(l)) await hl.loadLanguage(l);
  }

  marked.use({
    renderer: {
      code({ text, lang }) {
        const l = langOf(lang);
        const known = l && hl.getLoadedLanguages().includes(l);
        if (!known) return `<pre><code>${esc(text)}</code></pre>\n`;
        return hl.codeToHtml(text, { lang: l, theme: 'css-vars' }).replace(/ tabindex="0"/, '') + '\n';
      },
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        let id = slugify(inner.replace(/<[^>]+>/g, '').replace(/&(#\d+|\w+);/g, '')) || 'section';
        const n = usedIds.get(id) || 0;
        usedIds.set(id, n + 1);
        if (n) id += `-${n}`;
        if (depth === 2 || depth === 3) headings.push({ id, depth, html: renderPlaceholders(inner.replace(/<[^>]+>/g, '')) });
        return `<h${depth} id="${id}"><a class="heading-anchor" href="#${id}">${inner}</a></h${depth}>\n`;
      },
      image({ href, title, text }) {
        const t = title ? ` title="${esc(title)}"` : '';
        return `<img src="${esc(href)}" alt="${esc(text)}"${t} loading="lazy" decoding="async">`;
      },
    },
  });

  return { html: renderPlaceholders(marked.parser(tokens)), headings };
}
