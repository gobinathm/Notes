#!/usr/bin/env node
// No-JS smoke test (gobinath.com docs/DESIGN.md §8). VitePress pre-renders every page to HTML, so if
// the built files contain the content, visitors without JavaScript can read it.
// Run after `npm run docs:build`: npm run smoke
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
const text = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');

if (!existsSync(dist)) { console.error('[smoke] dist missing: run `npm run docs:build` first'); process.exit(1); }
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
  // There is no /search page; search opens in place
  if (html.includes('SearchAction')) problems.push(`${rel}: advertises a search page that does not exist`);
  if (!/<h1[\s>]/.test(html)) problems.push(`${rel}: no <h1>`);
  if (rel.startsWith('certifications/') && !rel.endsWith('certifications/index.html') && text(html).split(/\s+/).length < 120)
    problems.push(`${rel}: under 120 words of readable text`);
  // The author note is the only in-page path to gobinath.com. noreferrer would hide where visits come from.
  if (rel.startsWith('certifications/')) {
    const link = html.match(/<a[^>]*data-umami-event="author-note-to-home"[^>]*>/)?.[0];
    if (!link) problems.push(`${rel}: author note missing`);
    else if (/noreferrer/.test(link)) problems.push(`${rel}: author note link hides the referrer`);
  }
}

for (const must of ['index.html', 'privacy.html', 'ai-disclaimer.html', 'sitemap.xml', 'llms.txt'])
  if (!existsSync(join(dist, must))) problems.push(`missing ${must}`);

// Both security policies (page meta tag and Cloudflare header) must allow the Spotify players
const policies = { 'index.html': /http-equiv="Content-Security-Policy" content="([^"]*)"/, _headers: /Content-Security-Policy: (.*)/ };
for (const [file, find] of Object.entries(policies)) {
  const frames = readFileSync(join(dist, file), 'utf8').match(find)?.[1].match(/frame-src ([^;]*)/)?.[1].split(' ') ?? [];
  for (const host of ['https://open.spotify.com', 'https://creators.spotify.com'])
    if (!frames.includes(host)) problems.push(`${file}: security policy blocks ${host} players`);
}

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
