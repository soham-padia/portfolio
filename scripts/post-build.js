// Copies the notes app shell (dist/blog.html) into every known notes route
// directory so GitHub Pages serves a 200 directly instead of falling through
// to 404.html. The homepage (dist/index.html) is a separate static page.
//
// Each post's copy gets that post's title, description, canonical URL and
// plate card, because link previews (LinkedIn, Slack, iMessage…) read the
// HTML as served and never run the app. A crossposted note's canonical URL is
// the original's (posts.json `crosspost.url`), so search engines credit that.
// A post can bring its own preview image (`image`) instead of its plate's card.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const SITE = 'https://soham-padia.github.io';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const src  = join(dist, 'blog.html');
const shell = readFileSync(src, 'utf-8');

// Plate captions as on the homepage, e.g. "Plate IV. A measuring dial, being steered."
const captions = [...readFileSync(join(dist, 'index.html'), 'utf-8')
  .matchAll(/<span class="cap" data-i="(\d)">([^<]*)<\/span>/g)].map(m => m[2]);

const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function withMeta(html, meta) {
  // [pattern up to the value, value]; every tag must already exist in blog.html
  const tags = [
    [/(<title>)[^<]*/, meta.title],
    [/(<meta name="description" content=")[^"]*/, meta.description],
    [/(<link rel="canonical" href=")[^"]*/, meta.canonical ?? meta.url],
    [/(<meta property="og:type" content=")[^"]*/, 'article'],
    [/(<meta property="og:url" content=")[^"]*/, meta.url],
    [/(<meta property="og:title" content=")[^"]*/, meta.title],
    [/(<meta property="og:description" content=")[^"]*/, meta.description],
    [/(<meta property="og:image" content=")[^"]*/, meta.image],
    [/(<meta property="og:image:width" content=")[^"]*/, String(meta.width)],
    [/(<meta property="og:image:height" content=")[^"]*/, String(meta.height)],
    [/(<meta property="og:image:alt" content=")[^"]*/, meta.imageAlt],
    [/(<meta name="twitter:title" content=")[^"]*/, meta.title],
    [/(<meta name="twitter:description" content=")[^"]*/, meta.description],
    [/(<meta name="twitter:image" content=")[^"]*/, meta.image],
    [/(<meta name="twitter:image:alt" content=")[^"]*/, meta.imageAlt],
  ];
  for (const [re, value] of tags) {
    if (!re.test(html)) throw new Error(`blog.html is missing ${re}`);
    html = html.replace(re, (_, start) => start + esc(value));
  }
  return html;
}

function place(route, html) {
  const dir = join(dist, route);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}

// Static routes
place('blog', shell);

// One directory per post slug
const posts = JSON.parse(readFileSync(join(dist, 'blog', 'posts.json'), 'utf-8'));
for (const post of posts) {
  const plate = post.plate >= 1 && post.plate <= 7 ? post.plate : 1;
  place(`blog/${post.slug}`, withMeta(shell, {
    title: `${post.title} — Soham Padia`,
    description: post.excerpt,
    url: `${SITE}/blog/${post.slug}/`,
    canonical: post.crosspost?.url,
    image: post.image ? `${SITE}/blog/${post.image.file}` : `${SITE}/img/share/plate-${plate}.jpg`,
    width: post.image?.width ?? 1200,
    height: post.image?.height ?? 630,
    imageAlt: post.image?.alt ?? `${captions[plate - 1] ?? `Plate ${plate}.`} Printed in cyanotype.`,
  }));
}

// /blog is served from blog/index.html; drop the flat copy so it can't shadow it
rmSync(src);

console.log(`✓ pre-rendered ${1 + posts.length} routes`);
