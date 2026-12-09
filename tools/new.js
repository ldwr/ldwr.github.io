// Creates a new post file
// npm run new "x"

import fs from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline/promises';
import { slugify, today } from './lib/util.js';

const ROOT = path.resolve(import.meta.dirname, '..');

let title = process.argv.slice(2).join(' ').trim();
if (!title) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  title = (await rl.question('title: ')).trim();
  rl.close();
}
if (!title) {
  console.error('no title given');
  process.exit(1);
}

const site = JSON.parse(await fs.readFile(path.join(ROOT, 'content/site.json'), 'utf8'));
const date = today();
const file = path.join(ROOT, 'posts', `${date}-${slugify(title) || 'post'}.md`);

try {
  await fs.access(file);
  console.error(`already exists: ${path.relative(ROOT, file)}`);
  process.exit(1);
} catch {}

const safeTitle = /^[\["']/.test(title) || title === 'true' || title === 'false' ? `"${title}"` : title;
await fs.writeFile(
  file,
  `---
title: ${safeTitle}
date: ${date}
tags: []
description:
draft: true
---

{{write: your post}}
`
);

console.log(`created ${path.relative(ROOT, file).replaceAll('\\', '/')}`);
console.log(`tags you can use: ${Object.keys(site.tags).join(', ')}`);
console.log(`it's a draft: set "draft: false" when it's ready to publish`);
