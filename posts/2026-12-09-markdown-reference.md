---
title: markdown reference
date: 2026-12-09
tags: [dev, psych]
description: every markdown feature the site supports, so you can see how it looks
draft: true
---

This draft is never published (`draft: true`). It shows up only in `npm run dev`, so you can check how everything looks. Delete it whenever you like.

## Headings

The post title is the page's top heading, so start sections at `##`.

### Third level

#### Fourth level

## Text

Plain paragraph text. *Italic*, **bold**, ***both***, ~~strikethrough~~, `inline code`, and [a link](/about/). Keyboard: <kbd>ctrl</kbd> + <kbd>c</kbd>.

> A blockquote. It can span
> several lines.

---

## Lists

- an item
- another item
  - nested item
- last item

1. first
2. second
3. third

## Code

```js
// fenced code blocks get highlighted at build time
export function greet(name = 'world') {
  const msg = `hello, ${name}`;
  return msg.length > 10 ? msg : null; // a comment
}
```

```python
def mean(xs: list[float]) -> float:
    """Average of a list."""
    return sum(xs) / len(xs) if xs else 0.0
```

```
a block with no language stays plain
```

## Table

| column | another | third |
| ------ | ------- | ----- |
| a      | b       | c     |
| d      | e       | f     |

## Image

Put images in `assets/img/` and link them as `![alt text](/assets/img/name.png)`.

## Placeholder

{{write: this is what an unwritten placeholder looks like}}

---

# HOW TO

You write Markdown, run one command, and push. The site GitHub serves is plain HTML and CSS in `docs/`, with no JavaScript.

```
posts/          your blog posts (.md)
content/        home.md, about.md, projects.md, blog.md, 404.md   ← page text
                site.json      ← site name, nav, tags, footer links, small UI labels
                projects.json  ← which GitHub repos to show
assets/         style.css, fonts/, img/, favicon.svg
tools/          the build scripts (you don't need to touch these)
docs/           GENERATED: the actual website. Don't edit by hand.
```

## Commands

First time only: `npm install`

| command | what it does |
|---|---|
| `npm run dev` | Preview at http://localhost:8080. Rebuilds and reloads when you save. Shows drafts. |
| `npm run new "Post title"` | Creates `posts/YYYY-MM-DD-post-title.md` as a draft. |
| `npm run build` | Builds the real site into `docs/` (drafts left out). Run before every push. |
| `npm run build -- --refresh` | Same, but re-fetches repo info from GitHub right away (it's otherwise cached for 6 hours). |

## Writing a post

```
---
title: My post
date: 2026-12-09
tags: [dev, psych]
description: one line, used for link previews and search results
draft: false
---

Your text in Markdown. Use ## for section headings (the title is already the top heading).
```

- **draft: true** means it shows in `npm run dev` only. Flip it to `false` to publish.
- **tags** must be listed in `content/site.json` under `"tags"`. Add new ones there (`"short": "full name"`).
- The URL comes from the file name: `posts/2026-12-09-my-post.md` becomes `/blog/my-post/`. Add `slug: something` to override it.
- Images go in `assets/img/`. Use them like this: `![description](/assets/img/photo.jpg)`.
- Code blocks with a language (` ```js `, ` ```python `, …) get highlighted when the site is built.
- `posts/2026-12-09-markdown-reference.md` is a draft that shows every feature. Keep it or delete it.

## Placeholders

Any `{{write: ...}}` shows up as an orange dashed box, and the build lists every file that still has one. Replace each one with your own text.

## Projects page

Add repos to `content/projects.json` in the order you want them:

```json
{
  "pinned": [
    "umbrella",
    { "repo": "some-repo", "description": "your own blurb instead of the GitHub description" },
    "someone-else/their-repo"
  ]
}
```

The name, description, language (with GitHub's language color), stars and last update are fetched when you build.

## Publishing (first time)

1. Create the repo `ldwr.github.io` on GitHub and push this folder to it.
2. On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/docs`**.
3. From then on: `npm run build`, commit, push. It goes live in about a minute.

Custom domain later: put it in `content/site.json` as `"cname": "example.com"` and change `"url"`, then rebuild.

## Changing the look

All styling is in `assets/style.css`. The colors are at the top. `#425870` is `--slate`.
`--width` sets how wide the content is, and `--sidebar` sets the width of the post sidebar.

The post sidebar lists your `##` and `###` headings, so a post with no headings shows only the progress and "top" link. It appears on screens at least 1024px wide, while scrolling or on hover. To keep it always visible, delete the three `.js-sidebar` lines in `style.css`.
The page HTML lives in `tools/lib/templates.js` if you ever want to change the structure.
