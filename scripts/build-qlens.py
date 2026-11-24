"""Build /research/q-lens/ from the author's qlens_post folder, in the site's theme.
Usage: python3 -I scripts/build-qlens.py ~/Downloads/qlens_post public/research/q-lens [YYYY-MM-DD]
The date fills the post's {{PUBLISH_DATE}}; without it the page shows no date."""
import datetime, html, json, os, re, shutil, struct, sys

SRC, OUT = sys.argv[1], sys.argv[2]
DATE = datetime.date.fromisoformat(sys.argv[3]) if len(sys.argv) > 3 else None
J, Q = "#eb6834", "#2a78d6"   # the README's colours: slope J orange, bend Q blue

# ---------- assets ----------
os.makedirs(os.path.join(OUT, "figures"), exist_ok=True)
for f in os.listdir(os.path.join(SRC, "figures")):
    if f.endswith(".png"):
        shutil.copyfile(os.path.join(SRC, "figures", f), os.path.join(OUT, "figures", f))

def png_size(p):
    with open(p, "rb") as fh:
        head = fh.read(24)
    return struct.unpack(">II", head[16:24])

# ---------- interactive pages, restyled to the site's paper, ink and Garamond, light only ----------
SERIF = '"EB Garamond", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif'
LIGHT = {"--bg": "#F3F0E8", "--surface": "#F9F7F2", "--ink": "#1D3344", "--ink-2": "#4E6575", "--ink-3": "#6B7E8A",
         "--line": "#DCD5C6", "--grid": "#E6E0D3", "--axis": "#C9C1B0", "--band": "#E4E8EC", "--hl": "#E4E9EF",
         "--null": "#C9C1B0", "--j": J, "--q": Q, "--both": Q, "--either": J, "--hi-bg": "#1D3344", "--hi-fg": "#F9F7F2"}

def restyle(name):
    src = open(os.path.join(SRC, "interactive", name, "index.html"), encoding="utf-8").read()
    title = re.search(r"<title>(.*?)</title>", src).group(1)
    s = src
    def rep(a, b, count=1):
        nonlocal s
        assert s.count(a) == count, (name, a, s.count(a))
        s = s.replace(a, b)
    # dark-mode blocks out: the site is light only
    s, n = re.subn(r"@media \(prefers-color-scheme: dark\) \{ :root:not\(\[data-theme=\"light\"\]\) \{.*?color-scheme: dark; \} \}\n", "", s, flags=re.S); assert n == 1
    s, n = re.subn(r":root\[data-theme=\"dark\"\] \{.*?color-scheme: dark; \}\n", "", s, flags=re.S); assert n == 1
    root = re.search(r":root \{(.*?)\}", s, re.S)
    block = root.group(1)
    for k, v in LIGHT.items():
        block = re.sub(re.escape(k) + r": #[0-9a-fA-F]{3,6};", f"{k}: {v};", block)
    block = re.sub(r'--f-display: [^;]*;', f"--f-display: {SERIF};", block)
    block = re.sub(r'--f-body: [^;]*;', f"--f-body: {SERIF};", block)
    block += "  color-scheme: light;\n"
    s = s[:root.start(1)] + block + s[root.end(1):]
    assert "#121518" not in s and "#f5f6f7" not in s, name
    rep('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap">',
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=JetBrains+Mono:wght@400;500&display=swap">')
    rep("body { background: var(--bg); color: var(--ink); font: 15px/1.5 var(--f-body);",
        "html { font-size: 17px; }\nbody { margin: 0; background: var(--bg); color: var(--ink); font: 17px/1.5 var(--f-body); font-variant-numeric: lining-nums; -webkit-font-smoothing: antialiased;")
    rep("padding-block: 28px 48px; }", "padding-block: 6px 10px; }")
    rep("font-weight: 600; margin: 0; text-wrap: balance; letter-spacing: -0.01em; }", "font-weight: 500; margin: 0; text-wrap: balance; }")
    s = s.replace("border-radius: 12px", "border-radius: 6px")
    s = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
         '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
         '<meta name="robots" content="noindex">\n'
         '<!-- Embedded in /research/q-lens/ as a figure. Restyled to the site; behaviour and data are the author\'s. -->\n' + s)
    rep("</style>\n", "</style>\n</head>\n<body>\n")
    s = s.rstrip("\n") + "\n</body>\n</html>\n"
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(s)
    for f in os.listdir(os.path.join(SRC, "interactive", name)):
        if f.endswith(".json"):
            shutil.copyfile(os.path.join(SRC, "interactive", name, f), os.path.join(d, f))
    return title

for name in ("swap-explorer", "what-made-this-step"):
    restyle(name)

# ---------- the post ----------
md = open(os.path.join(SRC, "post.md"), encoding="utf-8").read()
fm_txt, body = re.match(r"---\n(.*?)\n---\n(.*)", md, re.S).groups()
FM = {}
for line in fm_txt.splitlines():
    k, v = line.split(":", 1); v = v.strip()
    FM[k.strip()] = json.loads(v) if v.startswith('"') else v

def curl(t):
    t = re.sub(r'(^|[\s(\[—–*_-])"', r"\1“", t)
    t = t.replace('"', "”")
    return t.replace("'", "’")

def inline(t):
    parts = re.split(r"(`[^`]+`)", t)
    out = []
    for p in parts:
        if p.startswith("`") and p.endswith("`") and len(p) > 1:
            out.append("<code>" + html.escape(p[1:-1], quote=False) + "</code>"); continue
        p = html.escape(p, quote=False)
        links = []
        def stash(m):
            links.append((m.group(1), m.group(2))); return f"\x00{len(links)-1}\x00"
        p = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", stash, p)
        p = curl(p)
        def strong(m):
            w = m.group(1)
            cls = ' class="j"' if w == "slope" else ' class="q"' if w == "bend" else ""
            return f"<strong{cls}>{w}</strong>"
        p = re.sub(r"\*\*([^*]+)\*\*", strong, p)
        p = re.sub(r"\*([^*\s][^*]*)\*", r"<em>\1</em>", p)
        p = re.sub(r"\x00(\d+)\x00", lambda m: f'<a href="{links[int(m.group(1))][1]}">{curl(links[int(m.group(1))][0])}</a>', p)
        out.append(p)
    return "".join(out)

def slug(t):
    return re.sub(r"[^a-z0-9]+", "-", t.lower().replace("'", "")).strip("-")

def fig4_svg(spec):
    """Two grouped bar panels from figures/fig4_attention_vs_lens.json."""
    W, H, pl, pr, pt, pb = 400, 250, 34, 8, 14, 30
    ser, col = spec["series"], spec["colors"]
    y = lambda v: pt + (1 - v) * (H - pt - pb)
    panels = []
    for P in spec["panels"]:
        g = []
        for v in (0, 0.25, 0.5, 0.75, 1):
            g.append(f'<line x1="{pl}" x2="{W-pr}" y1="{y(v):.1f}" y2="{y(v):.1f}" stroke="{"#9F9584" if v == 0 else "#E2DCCF"}" stroke-width="1"/>'
                     f'<text x="{pl-6}" y="{y(v)+4:.1f}" text-anchor="end" class="tick">{v:g}</text>')
        groups = list(P["groups"].items())
        gw = (W - pl - pr) / len(groups); bw = 30; gap = 6
        for gi, (gname, vals) in enumerate(groups):
            cx = pl + gw * (gi + .5); x0 = cx - (len(ser) * bw + (len(ser) - 1) * gap) / 2
            for si, sname in enumerate(ser):
                v = vals[sname]; x = x0 + si * (bw + gap)
                g.append(f'<rect x="{x:.1f}" y="{y(v):.1f}" width="{bw}" height="{y(0)-y(v):.1f}" fill="{col[sname]}"><title>{html.escape(gname)} · {html.escape(sname)}: {v:.2f}</title></rect>'
                         f'<text x="{x+bw/2:.1f}" y="{y(v)-5:.1f}" text-anchor="middle" class="val">{v:.2f}</text>')
            g.append(f'<text x="{cx:.1f}" y="{H-8}" text-anchor="middle" class="grp">{gname}</text>')
        ref = P.get("reference_line")
        if ref:
            g.append(f'<line x1="{pl}" x2="{W-pr}" y1="{y(ref["y"]):.1f}" y2="{y(ref["y"]):.1f}" stroke="#1D3344" stroke-width="1.2" stroke-dasharray="5 4"/>'
                     f'<text x="{W-pr}" y="{y(ref["y"])-5:.1f}" text-anchor="end" class="ref">{ref["label"]}</text>')
        panels.append(f'<div class="panel"><p class="pt">{html.escape(curl(P["metric"]))}</p>'
                      f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{html.escape(P["metric"])}">{"".join(g)}</svg></div>')
    legend = "".join(f'<span><i style="background:{col[s]}"></i>{html.escape(s)}</span>' for s in ser)
    return (f'<div class="chart4"><p class="ct">{html.escape(curl(spec["title"]))}</p><div class="legend">{legend}</div>'
            f'<div class="panels">{"".join(panels)}</div><p class="note">{html.escape(curl(spec["note"]))}</p></div>')

def figure(spec):
    F = {}
    for line in spec.strip().splitlines():
        k, v = line.split(":", 1); v = v.strip()
        F[k.strip()] = json.loads(v) if v.startswith('"') else v
    cap = f'<figcaption>{inline(F["caption"])}</figcaption>'
    if F["type"] == "image":
        w, h = png_size(os.path.join(SRC, F["src"]))
        return (f'<figure class="wide img" id="{F["id"]}"><img src="{F["src"]}" width="{w}" height="{h}" loading="lazy" '
                f'alt="{html.escape(F["alt"])}">{cap}</figure>')
    if F["type"] == "interactive":
        page = F["src"].replace("interactive/", "")
        return (f'<figure class="wide live" id="{F["id"]}"><iframe src="{page}" title="{html.escape(F["alt"])}" '
                f'height="{F["height"]}" loading="lazy"></iframe>{cap}</figure>')
    if F["type"] == "chart":
        spec4 = json.load(open(os.path.join(SRC, F["data"]), encoding="utf-8"))
        return (f'<figure class="wide chart" id="{F["id"]}" role="group" aria-label="{html.escape(F["alt"])}">'
                f'{fig4_svg(spec4)}{cap}</figure>')
    raise ValueError(F["type"])

# placeholders the author fills: none given yet, so they come out
body = body.replace(" {{PAPER_LINE}}", "").replace("{{CITATION_BLOCK}}", "")
assert "{{" not in body

blocks, toc, i = [], [], 0
lines = body.split("\n")
while i < len(lines):
    ln = lines[i]
    if not ln.strip():
        i += 1; continue
    if ln.startswith("```figure"):
        j = lines.index("```", i + 1)
        blocks.append(figure("\n".join(lines[i + 1:j]))); i = j + 1; continue
    if ln.startswith("## "):
        t = ln[3:].strip(); sid = slug(t); toc.append((sid, t))
        blocks.append(f'<h2 id="{sid}">{inline(t)}</h2>'); i += 1; continue
    if ln.startswith("|"):
        rows = []
        while i < len(lines) and lines[i].startswith("|"):
            rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")]); i += 1
        head, rows = rows[0], [r for r in rows[2:]]
        def hcls(c):
            return ' class="q"' if "½Q" in c else ' class="j"' if "(J)" in c else ""
        th = "".join(f"<th{hcls(c)}>{inline(c)}</th>" for c in head)
        tb = "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in rows)
        blocks.append(f'<div class="tbl"><table><thead><tr>{th}</tr></thead><tbody>{tb}</tbody></table></div>'); continue
    if ln.startswith("- "):
        items = []
        while i < len(lines) and (lines[i].startswith("- ") or lines[i].startswith("  ")):
            if lines[i].startswith("- "): items.append(lines[i][2:].strip())
            else: items[-1] += " " + lines[i].strip()
            i += 1
        blocks.append("<ul>" + "".join(f"<li>{inline(x)}</li>" for x in items) + "</ul>"); continue
    para = []
    while i < len(lines) and lines[i].strip() and not lines[i].startswith(("```", "## ", "|", "- ")):
        para.append(lines[i].strip()); i += 1
    blocks.append(f"<p>{inline(' '.join(para))}</p>")

# the credits section reads as the page's foot
ci = next(k for k, b in enumerate(blocks) if b.startswith('<h2 id="credits"'))
content = "\n".join(blocks[:ci]) + '\n<footer class="credits">\n' + "\n".join(blocks[ci:]) + "\n</footer>"

toc_html = "".join(f'<li><a href="#{sid}">{inline(t)}</a></li>' for sid, t in toc)
title, sub, summary = curl(FM["title"]), curl(FM["subtitle"]), curl(FM["summary"])
URL = "https://soham-padia.github.io/research/q-lens/"
desc = html.escape(summary, quote=True)

PAGE = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{html.escape(title)} — Soham Padia</title>
<meta name="description" content="{desc}">
<meta name="author" content="Soham Padia">
<meta name="theme-color" content="#F3F0E8">
<link rel="icon" type="image/png" sizes="32x32" href="/img/icon/icon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="/img/icon/icon-192.png">
<link rel="apple-touch-icon" href="/img/icon/apple-touch-icon.png">
<link rel="canonical" href="{URL}">
<meta property="og:type" content="article">
{('<meta property="article:published_time" content="' + DATE.isoformat() + '">\n') if DATE else ""}<meta property="og:site_name" content="Soham Padia">
<meta property="og:url" content="{URL}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="https://soham-padia.github.io/img/share/plate-3.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Plate III. Faint paths, and one strong direction. Printed in cyanotype.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{html.escape(title)}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="https://soham-padia.github.io/img/share/plate-3.jpg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=JetBrains+Mono:wght@400&display=swap">
<style>
/* "{title}": the Q-lens post, built from the author's qlens_post folder (post.md, figures, two interactive pages).
   The site's paper, ink and Garamond, light only. Colours that carry meaning: the slope J is orange, the bend Q is blue. */
:root{{
  --paper:#F3F0E8; --surface:#F9F7F2; --ink:#1D3344; --ink-soft:#4E6575; --ink-faint:#6B7E8A; --rule:#DCD5C6;
  --j:{J}; --q:{Q};
  --serif:"EB Garamond","Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
  --mono:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
  --col:680px; --gut:1.25rem;
  color-scheme:light;
}}
*,*::before,*::after{{box-sizing:border-box}}
html{{background:var(--paper);scroll-padding-top:1.5rem}}
body{{margin:0;background:var(--paper);color:var(--ink);font-family:var(--serif);font-size:clamp(19px,1rem + .3vw,21px);line-height:1.6;
  font-variant-numeric:oldstyle-nums;-webkit-font-smoothing:antialiased;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}}
a{{color:inherit;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.2em;text-decoration-color:var(--ink-faint)}}
a:hover{{text-decoration-color:currentColor}}
:focus-visible{{outline:2px solid var(--ink);outline-offset:3px;border-radius:2px}}
code{{font-family:var(--mono);font-size:.78em;background:var(--surface);border:1px solid var(--rule);border-radius:3px;padding:.05em .3em;font-variant-numeric:normal}}

.site-top{{display:flex;justify-content:space-between;align-items:baseline;gap:.4rem 1rem;flex-wrap:wrap;padding:1.5rem clamp(1.5rem,4vw,4rem) 0 clamp(1.5rem,6vw,6rem);font-size:.95em}}
.site-top .name{{font-style:italic;text-decoration:none}}
.site-links{{display:flex;flex-wrap:wrap;gap:.4rem 1.5rem}}
@media (max-width:820px){{.site-top{{padding:.9rem 1.3rem 0;font-size:.88em}}.site-links{{gap:.3rem 1rem}}}}

/* one column of about 680px; figures run wider, up to 1000px */
.page{{max-width:calc(var(--col) + 2*var(--gut));margin:0 auto;padding:clamp(3rem,9vh,6rem) var(--gut) 5rem}}
.kicker{{font-style:italic;color:var(--ink-soft);margin:0 0 .6em}}
h1{{font-weight:400;margin:0 0 .4em;font-size:clamp(2.3rem,1.4rem + 3vw,3.5rem);line-height:1.05;letter-spacing:-.01em;text-wrap:balance}}
.sub{{font-size:1.18em;line-height:1.45;margin:0 0 1em;color:var(--ink);text-wrap:pretty}}
.byline{{margin:0;color:var(--ink-soft)}}
.byline a{{white-space:nowrap}}
header{{margin-bottom:2.4em}}

.toc{{border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);padding:.9em 0 1em;margin:0 0 2.4em}}
.toc p{{margin:0 0 .4em;font-style:italic;color:var(--ink-soft)}}
.toc ol{{margin:0;padding:0 0 0 1.4em;font-size:.95em}}
.toc li{{margin:.15em 0}}
.toc a{{text-decoration:none}}
.toc a:hover{{text-decoration:underline}}

article > p, article ul{{text-wrap:pretty}}
article p{{margin:0 0 1em}}
article ul{{margin:0 0 1.2em;padding-left:1.2em}}
article li{{margin:0 0 .55em}}
article h2{{font-weight:500;font-size:1.55em;line-height:1.2;margin:2.2em 0 .7em;text-wrap:balance}}
strong{{font-weight:600}}
strong.j{{box-shadow:inset 0 -.18em 0 color-mix(in srgb,var(--j) 55%,transparent)}}
strong.q{{box-shadow:inset 0 -.18em 0 color-mix(in srgb,var(--q) 55%,transparent)}}

.tbl{{overflow-x:auto;margin:0 0 1.4em}}
table{{border-collapse:collapse;width:100%;font-variant-numeric:lining-nums tabular-nums;font-size:.95em}}
th,td{{text-align:left;padding:.4em .8em .4em 0;border-bottom:1px solid var(--rule);vertical-align:baseline}}
thead th{{font-weight:500;border-bottom:1.5px solid var(--ink)}}
th.j{{color:#B4471A}} th.q{{color:#1F5FAE}}

/* figures: wider than the text, centred on it */
figure{{margin:2em 0 2.2em}}
figure.wide{{width:min(1000px,100vw - 2.5rem);margin-left:calc((100% - min(1000px,100vw - 2.5rem)) / 2)}}
figure.img img{{display:block;width:100%;height:auto;mix-blend-mode:multiply}}
figure.img{{width:min(900px,100vw - 2.5rem);margin-left:calc((100% - min(900px,100vw - 2.5rem)) / 2)}}
figcaption{{max-width:var(--col);margin:.7em auto 0;color:var(--ink-soft);font-size:.9em;line-height:1.45;text-wrap:pretty}}
figure.live iframe{{display:block;width:100%;border:0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);background:var(--paper)}}

.chart4{{font-variant-numeric:lining-nums}}
.chart4 .ct{{margin:0 0 .3em;font-weight:500;text-align:center;text-wrap:balance}}
.chart4 .legend{{display:flex;justify-content:center;flex-wrap:wrap;gap:.3em 1.3em;font-size:.88em;color:var(--ink-soft);margin:0 0 .4em}}
.chart4 .legend i{{display:inline-block;width:.8em;height:.8em;border-radius:2px;margin-right:.4em;vertical-align:-.05em}}
.chart4 .panels{{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem 2rem}}
.chart4 .pt{{margin:0 0 .2em;font-style:italic;color:var(--ink-soft);font-size:.9em;text-align:center;text-wrap:balance}}
.chart4 svg{{display:block;width:100%;height:auto;overflow:visible}}
.chart4 svg text{{font-family:var(--serif);fill:var(--ink-soft);font-size:13px}}
.chart4 svg .val{{fill:var(--ink);font-size:13.5px}}
.chart4 svg .grp{{fill:var(--ink);font-size:15px}}
.chart4 svg .ref{{fill:var(--ink);font-style:italic}}
.chart4 .note{{max-width:var(--col);margin:.8em auto 0;font-size:.78em;line-height:1.45;color:var(--ink-faint)}}
@media (max-width:700px){{.chart4 .panels{{grid-template-columns:minmax(0,1fr)}}}}

.credits{{border-top:1px solid var(--rule);margin-top:3em;color:var(--ink-soft);font-size:.92em}}
.credits h2{{font-size:1.2em;margin-top:1.4em}}

/* wide screens: the text stays centred on the page, the contents stick in the left margin,
   and figures widen evenly on both sides. --fw is the widest figure that leaves room for the contents (2rem + 200px + 24px
   on the left); the contents sit 24px clear of a figure of that width, so the two never overlap. */
@media (min-width:1240px){{
  .page{{max-width:none;display:grid;grid-template-columns:minmax(var(--gut),1fr) var(--col) minmax(var(--gut),1fr);padding-left:0;padding-right:0;
    --fw:max(var(--col),min(1000px,100vw - 512px))}}
  .page > header,.page > article{{grid-column:2}}
  .toc{{grid-column:1;grid-row:2;justify-self:end;width:200px;margin:0 max(3rem,(var(--fw) - var(--col)) / 2 + 24px) 0 0;align-self:start;position:sticky;top:1.5rem;border:0;padding:0;font-size:.85em}}
  .toc ol{{list-style:none;padding:0;border-left:1px solid var(--rule)}}
  .toc li{{margin:0}}
  .toc a{{display:block;padding:.3em 0 .3em .9em;margin-left:-1px;border-left:2px solid transparent;color:var(--ink-soft);line-height:1.3}}
  .toc a[aria-current="true"]{{color:var(--ink);border-left-color:var(--ink)}}
  figure.wide,figure.img{{--w:var(--fw);width:var(--w);margin-left:calc((100% - var(--w)) / 2)}}
  figure.img{{--w:min(900px,var(--fw))}}
}}
/* phones: interactive figures go edge to edge */
@media (max-width:700px){{
  figure.live{{width:100vw;margin-left:calc((100% - 100vw) / 2)}}
  figure.live figcaption{{padding:0 var(--gut)}}
}}
</style>
</head>
<body>
<nav class="site-top" aria-label="Site">
  <a class="name" href="/">Soham Padia</a>
  <span class="site-links">
    <a href="/blog">Notes</a>
    <a href="/lab/">Lab</a>
    <a href="mailto:padia.so@northeastern.edu">Email</a>
    <a href="https://github.com/soham-padia">GitHub</a>
    <a href="https://linkedin.com/in/soham-padia">LinkedIn</a>
    <a href="/talk/">Talk to me about…</a>
  </span>
</nav>
<main class="page">
<header>
  <p class="kicker">Research{(" · <time datetime=\"" + DATE.isoformat() + "\">" + DATE.strftime("%B ") + str(DATE.day) + DATE.strftime(", %Y") + "</time>") if DATE else ""}</p>
  <h1>{html.escape(title)}</h1>
  <p class="sub">{html.escape(sub)}</p>
  <p class="byline">{html.escape(FM["author"])} · {html.escape(FM["affiliation"])} · <a href="{FM["code_url"]}">Code on GitHub</a></p>
</header>
<nav class="toc" aria-label="Contents"><p>Contents</p><ol>{toc_html}</ol></nav>
<article>
{content}
</article>
</main>
<script>
// Each interactive figure is a same-origin page: size its frame to its content, so it never scrolls inside.
document.querySelectorAll("figure.live iframe").forEach(function (f) {{
  f.addEventListener("load", function () {{
    try {{
      var d = f.contentDocument, b = d && d.body;
      if (!b) return;
      var fit = function () {{ var h = Math.ceil(b.getBoundingClientRect().height); if (h > 50) f.style.height = h + "px"; }};
      new ResizeObserver(fit).observe(b); fit();
    }} catch (e) {{ /* keep the given height, and let it scroll */ }}
  }});
}});
// The contents mark the section being read.
(function () {{
  var links = [].slice.call(document.querySelectorAll(".toc a"));
  var heads = links.map(function (a) {{ return document.getElementById(a.getAttribute("href").slice(1)); }});
  function mark() {{
    var cur = -1;
    heads.forEach(function (h, i) {{ if (h.getBoundingClientRect().top < window.innerHeight * 0.3) cur = i; }});
    links.forEach(function (a, i) {{ a.setAttribute("aria-current", i === cur ? "true" : "false"); }});
  }}
  addEventListener("scroll", mark, {{ passive: true }}); mark();
}})();
</script>
</body>
</html>
"""
for bad in ("{{", "TODO", "/scratch", "/work/", "padia.so@gmail", "generated with", "Read the paper"):
    assert bad not in PAGE, bad
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(PAGE)
print("ok", len(PAGE), "toc", [t for _, t in toc])
