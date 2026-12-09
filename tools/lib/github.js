// Fetches pinned repos from the GitHub API and language colours from github-linguist,
// at build time, results are cached in .cache/ so builds stay fast and work offline

import fs from 'node:fs/promises';
import path from 'node:path';

const HOUR = 3600e3;
const LINGUIST_URL = 'https://raw.githubusercontent.com/github-linguist/linguist/main/lib/linguist/languages.yml';

export async function loadProjects({ root, pinned, defaultOwner, refresh, offline, warn }) {
  const cacheDir = path.join(root, '.cache');
  await fs.mkdir(cacheDir, { recursive: true });
  const opts = { cacheDir, refresh, offline, warn };

  const repos = [];
  for (const entry of pinned) {
    const spec = typeof entry === 'string' ? { repo: entry } : entry;
    if (!spec?.repo) continue;
    const full = spec.repo.includes('/') ? spec.repo : `${defaultOwner}/${spec.repo}`;
    const data = await cached(`repo-${full.replace('/', '--')}.json`, 6 * HOUR, () => githubJSON(`repos/${full}`), opts);
    if (!data) {
      warn(`projects: could not load ${full} (skipped)`);
      continue;
    }
    repos.push({
      name: data.name,
      fullName: data.full_name,
      url: data.html_url,
      description: spec.description ?? data.description ?? '',
      language: data.language,
      stars: data.stargazers_count ?? 0,
      updated: (data.pushed_at || data.updated_at || '').slice(0, 10),
      homepage: data.homepage || '',
      archived: !!data.archived,
    });
  }

  let colors = {};
  if (repos.some((r) => r.language)) {
    colors = (await cached('linguist-colors.json', 24 * 30 * HOUR, fetchLinguistColors, opts)) || {};
  }
  for (const r of repos) r.color = colors[r.language] || null;
  return repos;
}

async function cached(name, maxAge, fetcher, { cacheDir, refresh, offline, warn }) {
  const file = path.join(cacheDir, name);
  let stale = null;
  try {
    const stat = await fs.stat(file);
    stale = JSON.parse(await fs.readFile(file, 'utf8'));
    if (!refresh && (offline || Date.now() - stat.mtimeMs < maxAge)) return stale;
  } catch {}
  try {
    const data = await fetcher();
    await fs.writeFile(file, JSON.stringify(data));
    return data;
  } catch (e) {
    if (stale) warn(`${name}: ${e.message} (using cached copy)`);
    else warn(`${name}: ${e.message}`);
    return stale;
  }
}

async function githubJSON(endpoint) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'static-site-build' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/${endpoint}`, { headers, signal: AbortSignal.timeout(10e3) });
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${endpoint}`);
  return res.json();
}

// languages.yml -> { "JavaScript": "#f1e05a", ... }
async function fetchLinguistColors() {
  const res = await fetch(LINGUIST_URL, { headers: { 'User-Agent': 'static-site-build' }, signal: AbortSignal.timeout(15e3) });
  if (!res.ok) throw new Error(`linguist ${res.status}`);
  const colors = {};
  let current = null;
  for (const line of (await res.text()).split('\n')) {
    const top = line.match(/^(?:"([^"]+)"|'([^']+)'|([^\s#][^:]*)):\s*$/);
    if (top) {
      current = top[1] ?? top[2] ?? top[3];
      continue;
    }
    const c = line.match(/^\s+color:\s*["']?(#[0-9a-fA-F]{3,8})["']?/);
    if (c && current) colors[current] = c[1];
  }
  if (!Object.keys(colors).length) throw new Error('linguist: no colours parsed');
  return colors;
}
