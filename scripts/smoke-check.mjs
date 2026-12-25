#!/usr/bin/env node
// No-JS smoke test (gobinath.com docs/DESIGN.md §8). VitePress pre-renders every page to HTML, so if
// the built files contain the content, visitors without JavaScript can read it.
// Run after `pnpm docs:build`: pnpm smoke
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(fileURLToPath(import.meta.url), '../../.vitepress/dist');
const problems = [];
const walk = (d, out = []) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    statSync(p).isDirectory() ? (n !== 'assets' && n !== 'cheatsheets' && walk(p, out)) : out.push(p);
  }
  return out;
};
// Words a visitor can read: everything outside tags, scripts and styles
const countWords = (html) => {
  let skip = '';
  let words = 0;
  for (const part of html.split('<')) {
    const end = part.indexOf('>');
    const tag = part.slice(0, end).split(/\s/)[0].toLowerCase();
    if (skip) { if (tag !== `/${skip}`) continue; skip = ''; }
    else if (tag === 'script' || tag === 'style') { skip = tag; continue; }
    words += part.slice(end + 1).split(/\s+/).filter(Boolean).length;
  }
  return words;
};

if (!existsSync(dist)) { console.error('[smoke] dist missing: run `pnpm docs:build` first'); process.exit(1); }
const pages = walk(dist).filter((p) => p.endsWith('.html'));
if (pages.length < 20) problems.push(`only ${pages.length} pages built`);

for (const p of pages) {
  const html = readFileSync(p, 'utf8');
  const rel = relative(dist, p);
  // Dark by default, also without JavaScript (DESIGN.md §3)
  if (!/<html[^>]*class="[^"]*\bdark\b/.test(html)) problems.push(`${rel}: <html> is not dark by default`);
  // Click-to-load only: no third-party players embedded on load
  if (/<iframe[^>]+src="https?:\/\/(?!([a-z0-9-]+\.)*gobinath\.com)/.test(html)) problems.push(`${rel}: embeds a third-party iframe`);
  // 404 and the certifications/ redirect stub have no article content by design
  if (rel === '404.html' || rel === 'certifications/index.html') continue;
  const title = (html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').replace(/&(amp|quot|lt|gt|#39);/g, '_');
  if (!title || title.length > 70) problems.push(`${rel}: title is ${title.length} characters, keep it to 1-70`);
  // Unfinished pages: hide them with srcExclude in .vitepress/config.mts until they're written
  if (/\[(CERT-CODE|Certification Name)\]/i.test(title)) problems.push(`${rel}: still has template text in its title`);
  // There is no /search page; search opens in place
  if (html.includes('SearchAction')) problems.push(`${rel}: advertises a search page that does not exist`);
  if (!/<h1[\s>]/.test(html)) problems.push(`${rel}: no <h1>`);
  if (rel.startsWith('certifications/') && !rel.endsWith('certifications/index.html') && countWords(html) < 120)
    problems.push(`${rel}: under 120 words of readable text`);
  // Shared links show this image, so it has to exist
  const image = html.match(/<meta property="og:image" content="https:\/\/notes\.gobinath\.com\/([^"]+)"/)?.[1];
  if (!image || !existsSync(join(dist, image))) problems.push(`${rel}: share image ${image ?? 'tag'} is missing`);
  // The author line and note are the in-page paths to gobinath.com. noreferrer would hide where visits come from.
  if (rel.startsWith('certifications/')) {
    for (const part of ['line', 'note']) {
      const links = html.match(new RegExp(`<a[^>]*data-umami-event="author-${part}-to-home"[^>]*>`, 'g')) ?? [];
      if (links.length !== 1) problems.push(`${rel}: author ${part} appears ${links.length} times, expected once`);
      else if (/noreferrer/.test(links[0])) problems.push(`${rel}: author ${part} link hides the referrer`);
    }
  }
}

for (const must of ['index.html', 'privacy.html', 'ai-disclaimer.html', 'sitemap.xml', 'llms.txt'])
  if (!existsSync(join(dist, must))) problems.push(`missing ${must}`);

// Every page listed for AI tools must exist
if (existsSync(join(dist, 'llms.txt'))) {
  const links = [...readFileSync(join(dist, 'llms.txt'), 'utf8').matchAll(/\]\(https:\/\/notes\.gobinath\.com\/([^)]*)\)/g)].map((m) => m[1]);
  if (links.length < 100) problems.push(`llms.txt: only ${links.length} pages listed`);
  for (const l of links) {
    const file = l === '' || l.endsWith('/') ? `${l}index.html` : `${l}.html`;
    if (!existsSync(join(dist, file))) problems.push(`llms.txt: ${l} does not exist`);
  }
}

if (problems.length) {
  console.error('[smoke] FAILED\n' + problems.map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log(`[smoke] ok (${pages.length} pages readable without JavaScript, dark by default)`);
