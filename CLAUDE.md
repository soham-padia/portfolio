# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Personal site for Soham Padia, deployed to GitHub Pages at https://soham-padia.github.io.

## Commands

- `npm run dev`: Vite dev server (homepage at `/`, blog at `/blog`)
- `npm run build`: production build into `dist/`; npm then runs `postbuild` (`scripts/post-build.js`) automatically
- `npm run preview`: serve the built `dist/`
- `./deploy.sh`: build, then force-replace the contents of the separate `soham-padia/soham-padia.github.io` repo with `dist/` and push. This repo is the source only; the live site is that other repo.

There are no tests or linters.

## Architecture

The site is a two-page Vite build (`build.rollupOptions.input` in `vite.config.js`):

- **`index.html`: the homepage.** It's a self-contained static page with inline CSS and an inline classic `<script>`. React and Tailwind don't touch it; at build time Vite only adds autoprefixer prefixes. It's a scroll-driven "cyanotype" piece:
  - Seven chapters (`.ch[data-i]`) are pinned in a fixed text panel. Captions and the plate index are matched by `data-i` / `data-go`. The chapter count is the constant `N = 7` in the script; the shader's `scene()` branches assume seven too.
  - Scrolling loops forever. `#track` is 3× the content height, and `onScroll` jumps by one period to keep the page in the middle copy; `recenter` does the same on `scrollend`, so the jump happens at rest.
  - Scrolling works differently by input. `layout()` sets two things: `seg` (scroll length per chapter) and `rest` (how much of that does nothing before the transition starts).
    - Trackpad or mouse, `(hover:hover) and (pointer:fine)`: one screen per chapter and `rest = 0`. The page snaps to `.snap` markers, which `layout()` puts at every chapter.
    - Touch: 1.5 screens per chapter, with `rest = 0.55` and no snapping.
  - A WebGL fragment shader (`FRAG`) draws one SDF "plate" per chapter (`scene()` / `sceneFaint()` / `dissolveOf()`) and morphs between them using `uA`, `uB` and `uK` (plate a giving way to plate b, k of the way). The script's `stage()` works these out: from the scroll position normally, or from a `jump` when an index numeral is clicked. A jump morphs straight to the plate, without passing the plates in between. Plate V is a canvas drawing (`drawWhisper`) uploaded as a texture. During transitions an SVG filter (`#mold`) is applied to the text.
  - On phones the text sits below the plate. `fitText()` lifts any chapter too tall for the room above the captions, so it never runs over them.
  - Adding, removing or reordering a chapter means updating the HTML sections, the captions, the index buttons, `N`, and every shader branch that's keyed on the scene number.
  - Simple view is for visitors who find the motion too much, so nothing in it is pinned, moves or blurs. The top bar's `#view` button switches it, and `localStorage['view']` remembers the choice.
    - Until a visitor chooses, it follows `prefers-reduced-motion`. A script in `<head>` sets `html.simple` before first paint, and the main script's `calm` mirrors it.
    - It's a book, not the stage. `html.simple` stacks the chapters down a paper page (`#F3F0E8`, the Notes paper). The scroll loop, snapping and canvas are all off (`inBook`).
    - Each chapter sits beside its plate. `printPlate()` renders each plate once, lazily, through the same shader, as a still tannin-toned cyanotype (`uLook`): brown-black and cream, with a brushed coating edge (`uDeckle`) onto the page's paper (`uPaper`).
  - The top bar's left end holds the view switch (`#view`), with the name beside it. On phones the name sits under the switch.
  - The loading screen (`#loader`) shows a small proof of Plate VII, the cat (`img/proof.webp`) and the line "Great things take time.".
    - The line appears once EB Garamond has loaded, so it never shows in a fallback font.
    - The screen lifts once the fonts have loaded and the print has drawn, including Plate V's drawing, whose creation stalls the page. On the first page of a visit the line also gets a second on screen.
    - Later pages in the same tab (a `sessionStorage` flag) lift as soon as loading is done.
  - The anonymous-note dialog posts to Web3Forms. The access key in `NOTES` is a public key by design.
- **`blog.html` + `src/`: "Notes", the React blog** (React Router, `react-markdown` + `remark-gfm`). It lives at `/blog` and `/blog/:slug`, but the site calls it "Notes" everywhere.
  - Links from the notes back to `/` must be plain `<a href="/">`, not router `<Link>`s, because the homepage isn't part of this app.
  - Styling is plain CSS in `src/components/blog/notes.css`, and the pages are light only. Tailwind and `src/index.css` aren't loaded.
  - The type and ink come from the homepage: EB Garamond, with the paper and ink of its note-sheet dialog.
  - `NotesChrome.jsx` holds the top bar (a copy of the homepage's), the plate captions, date formatting and quote curling. `remarkCurlQuotes` curls quotes in prose and leaves code alone.
- **`public/lab/<name>/index.html`: interactive lab pages.** These are standalone static pages (inline CSS and JS) that Vite copies as is, outside React. `public/lab/index.html` lists them, and the top bar's "Lab" goes there; add a lab by copying one of its `<li>`s.
  - `glu-gates/` is the GLU Gate Lab, an explorer of the 34 feed-forward gates of the stairs study (rounds 1–6), ported from a Claude artifact. When the artifact is updated, re-port it: take its CSS, body and scripts, and re-apply the site's palette, type sizes, top bar and wording changes.
  - Its gate maths and study numbers are the artifact's own. Its type, paper, ink and cyanotype chart colours are the site's, light only like Notes.
  - `rewiring/` is "Rewiring trained transformers": Q/K/V swaps, MLP-before-attention and layer-order runs on twelve open-weight models, ported from the "QKV Swap Generations" artifact. Its data (about 1 MB of JSON, generations shown unedited) is inline. The port drops the artifact's cluster details: the jobs table and job list, file paths, node and account names.
  - The Notes post `glu-gate-lab` is the study's write-up, structured like the LessWrong post. Its two figures (`fig-gates.webp`, `fig-sparsity.webp`) are drawn from the study data embedded in the lab page, rendered on white so Notes' multiply blend turns the background into the paper.
- **`public/talk/index.html`: "Talk to me about".** A static page listing things Soham loves talking about. To add a topic, copy one of its `<li>`s. Its "write anonymously" link goes to `/#write`, which opens the homepage's note form.
- **`public/research/q-lens/`: "The bend behind a thought"**, the Q-lens research post. The Lab index lists it first.
  - It's built from the author's `qlens_post` folder (`post.md` with fenced `figure` blocks, `figures/*.png`, two interactive pages and a README of rules). The author's text is final: keep its numbers, limits and wording, and its headings as the contents. Placeholders the author hasn't filled (publish date, paper link, citation) stay out.
  - `scripts/build-qlens.py` builds the whole directory from that folder: `python3 -I scripts/build-qlens.py ~/Downloads/qlens_post public/research/q-lens 2026-11-24` (the date fills `{{PUBLISH_DATE}}`). When the author sends a new folder, re-run it rather than editing the output. It turns the Markdown into `index.html`: a 680 px column, figures up to 1000 px, the contents sticky in the left margin on wide screens, and Figure 4 drawn as inline SVG from its JSON.
  - `swap-explorer/` and `what-made-this-step/` are the author's interactive pages with their JSON, embedded as same-origin iframes that size themselves to their content. Their behaviour and data are unchanged; their dark mode is removed and they use the site's paper, ink and Garamond.
  - The site's theme, light only. The colours that carry meaning come from the author: the slope J is orange `#eb6834`, the bend Q is blue `#2a78d6`, matching the figure images.
- **The top bar's links (Notes, Lab, Email, GitHub, LinkedIn, Talk to me about…) live in several copies:** `index.html`, `NotesChrome.jsx`, each lab page, the talk page and the research page. Change them all together.
- **Unused old homepage code.** The other components in `src/components/` (Hero, Projects, Navbar, AIAssistant, …) belong to the previous React homepage and are no longer mounted. So are `src/index.css`, the `public/*.json` files those components fetched, and `policy.md` / `research.md` / `resume.md`.

### Notes content

- **Where posts live.** Posts are served from `public/blog/<slug>/post.md`, plus any figures next to them.
- **`public/blog/posts.json`** lists them, with these fields:
  - `slug`, `file`, `title`, `date` (YYYY-MM-DD), `excerpt` (used for the meta description).
  - `summary`: the one line shown in the list.
  - `plate`: 1–7, which homepage plate heads the post. It defaults to 1.
  - `tags` and `epistemicStatus` are kept in the file but not rendered.
  - `crosspost`: `{ site, url }`, for a note first published elsewhere. The page shows "Also on <site>" by the date, and the pre-rendered page's canonical URL points to the original.
  - `straightQuotes`: `true` turns quote curling off for a post with literal strings to copy, such as token prefixes.
  - `image`: `{ file, width, height, alt }`, the post's own picture, with `file` relative to `public/blog/`. The page shows it whole at the top, in place of the plate's strip, and it replaces the plate's card as the link preview.
- **Collapsible sections.** LessWrong's markdown export writes them as a paragraph starting `+++ Title`, the content, then a paragraph of just `+++`. `remarkCollapsibles` turns these into `<details>`, so a LessWrong post can be pasted in as is.
- **Figures.** Each image opens full size when clicked. Its alt text doubles as the caption.
- **Titles.** The post page renders the title from `posts.json` and strips the markdown's leading `# ` line, so keep the two in sync.
- **Publishing.** A post only goes live once it has an entry in `posts.json`. `BlogPost` redirects unknown slugs to `/blog`, and `post-build.js` creates a route directory only for slugs listed there.
- **Images rendered from the homepage shader.** `scripts/render-art.cjs` renders every image that comes from the shader:
  - `public/img/plates/plate-<n>.webp`: the notes header strips.
  - `public/img/share/plate-<n>.jpg`: 1200×630 link-preview cards, captioned. Plate VII, the cat, is the site-wide card.
  - `public/img/icon/*`: the favicon and touch icon, made from Plate I with fattened branches so it reads at 16 px.
  - `public/img/proof.webp`: the homepage loading screen's proof of Plate VII, with little sand and its edge brushed away all round.
  - It lifts `FRAG`, `drawWhisper` and the captions straight out of `index.html`, uses the shader's own `uMode` 2 (no text wash), and patches in off-page modes: thickness, amount of sand, and a brushed transparent edge. Then it renders in headless Chrome.
  - Re-run it after changing the shader or the captions: `npm i --no-save playwright-core && node scripts/render-art.cjs`.
  - The caption text in `NotesChrome.jsx` duplicates the homepage's `.captions`.
- **The plate-to-post links.** Plate IV links to `/blog/steering-arena` and Plate V to `/blog/model-whisperers`. Each homepage chapter can carry one link to its write-up.
- **`Blog/`.** The `Blog/` directory at the repo root mirrors `public/blog/`, but the build doesn't read it. Avoid creating a lowercase `blog/` directory at the root: macOS is case-insensitive, so it would collide with `Blog/`.
- **Sitemap.** `public/sitemap.xml` is maintained by hand.

### GitHub Pages routing

- **Real URLs for known routes.** `post-build.js` copies `dist/blog.html` into `dist/blog/index.html` and `dist/blog/<slug>/index.html` for each post in `posts.json`, then deletes `dist/blog.html`. Known routes therefore return 200s.
- **Per-post link previews.** Each post's copy of the shell gets that post's `<title>`, description, canonical URL, `og:*`/`twitter:*` tags and `share/plate-<n>.jpg`. Link-preview scrapers never run the app, so these have to be in the served HTML. The tags it rewrites must already exist in `blog.html`; the script throws if one is missing.
- **Unknown `/blog/*` paths.** `public/404.html` rewrites them to `/blog/?/<rest>`, and an inline script in `blog.html` restores the path with `history.replaceState`. Any other unknown path redirects to `/`.
- **Dev server.** In dev, the `blog-fallback` plugin in `vite.config.js` serves `blog.html` for `/blog` and for extensionless `/blog/*` paths.
