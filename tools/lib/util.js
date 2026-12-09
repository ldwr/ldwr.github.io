// Small helpers shared by the build tools
// No dependencies

export function esc(s = '') {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function slugify(s) {
  return String(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Today's date in local time as YYYY-MM-DD
export function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Parses a simple front matter block:
//   ---
//   title: Hello
//   tags: [dev, psych]
//   draft: true
//   ---
export function parseFrontMatter(raw) {
  const text = raw.replace(/^﻿/, '');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/);
  if (!m) return { data: {}, body: text };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*):[ \t]*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let v = kv[2].trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      v = splitList(v.slice(1, -1));
    } else if (v === 'true' || v === 'false') {
      v = v === 'true';
    } else {
      v = unquote(v);
    }
    data[key] = v;
  }
  if (typeof data.tags === 'string') data.tags = splitList(data.tags);
  return { data, body: m[2] };
}

function splitList(s) {
  return s.split(',').map((x) => unquote(x.trim())).filter(Boolean);
}

function unquote(s) {
  if (s.length >= 2 && (s[0] === '"' || s[0] === "'") && s.at(-1) === s[0]) return s.slice(1, -1);
  return s;
}

// {{write: some hint}}  ->  visible placeholder box
// Get rid of this later once I've filled everything in
const WRITE_RE = /\{\{\s*write:\s*([\s\S]*?)\s*\}\}/g;
export function renderPlaceholders(html) {
  return html.replace(WRITE_RE, (_, hint) => `<span class="write">${hint}</span>`);
}
export function countPlaceholders(text) {
  return (String(text).match(WRITE_RE) || []).length;
}
