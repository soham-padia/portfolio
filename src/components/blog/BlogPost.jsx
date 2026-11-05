import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { PLATES, TopBar, Title, curl, formatDate, remarkCollapsibles, remarkCurlQuotes } from './NotesChrome';

const toId = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

export const BlogPost = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [content, setContent] = useState('');
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(false);
  const [activeId, setActiveId] = useState('');

  // Reset title on unmount
  useEffect(() => () => {
    document.title = 'Notes — Soham Padia';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', 'Research notes by Soham Padia.');
  }, []);

  // Load post
  useEffect(() => {
    window.scrollTo(0, 0);
    async function load() {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}blog/posts.json`);
        const posts = await res.json();
        const post = posts.find(p => p.slug === slug);
        if (!post) { navigate('/blog', { replace: true }); return; }
        setMeta(post);

        // Update page title and meta description for this post
        document.title = `${post.title} — Soham Padia`;
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.setAttribute('content', post.excerpt);

        const mdRes = await fetch(`${import.meta.env.BASE_URL}blog/${post.file}`);
        if (!mdRes.ok) throw new Error();
        // The page renders the title from posts.json, so drop the markdown's own h1
        setContent((await mdRes.text()).replace(/^\s*#\s[^\n]*\n/, ''));
      } catch {
        setError(true);
      }
    }
    load();
  }, [slug]);

  // Track active heading via IntersectionObserver
  useEffect(() => {
    if (!content) return;
    const headingEls = document.querySelectorAll('.n-prose h2[id], .n-prose h3[id]');
    if (!headingEls.length) return;

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries.filter(e => e.isIntersecting);
        if (visible.length) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-10% 0% -80% 0%' }
    );
    headingEls.forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [content]);

  // Extract headings from raw markdown for the ToC
  const headings = useMemo(() => {
    return content
      .split('\n')
      .filter(l => /^#{2,3}\s/.test(l))
      .map(l => {
        const m = l.match(/^(#{2,3})\s+(.+)/);
        if (!m) return null;
        return { level: m[1].length, text: m[2], id: toId(m[2]) };
      })
      .filter(Boolean);
  }, [content]);

  // A post with its own image shows it at the top, whole, in place of its plate's strip
  const cover = meta?.image;
  const plate = PLATES[meta?.plate] ?? PLATES[1];
  const plateNo = PLATES[meta?.plate] ? meta.plate : 1;

  const imageBase = meta
    ? `${import.meta.env.BASE_URL}blog/${meta.file.split('/')[0]}/`
    : `${import.meta.env.BASE_URL}blog/`;

  // A post with literal strings to copy (token prefixes, say) sets straightQuotes
  const quote = meta?.straightQuotes ? (t) => t : curl;
  const plugins = [remarkGfm, ...(meta?.straightQuotes ? [] : [remarkCurlQuotes]), remarkCollapsibles];

  const components = {
    // Figures open full size, for the dense ones
    img({ src, alt }) {
      const resolved = src?.startsWith('http') ? src : imageBase + src;
      return (
        <figure>
          <a href={resolved} target="_blank" rel="noopener"><img src={resolved} alt={alt} loading="lazy" /></a>
          {alt && <figcaption>{alt}</figcaption>}
        </figure>
      );
    },
    // An image on its own line arrives wrapped in <p>; a <figure> can't live inside one
    p({ node, children }) {
      const only = node?.children?.length === 1 && node.children[0].tagName === 'img';
      return only ? <>{children}</> : <p>{children}</p>;
    },
    table({ children }) {
      return <div className="n-table"><table>{children}</table></div>;
    },
    // Keep remark-gfm's own id/class (e.g. the sr-only footnotes heading)
    h2({ node, children, ...props }) {
      return <h2 {...props} id={props.id ?? toId(children)}>{children}</h2>;
    },
    h3({ node, children, ...props }) {
      return <h3 {...props} id={props.id ?? toId(children)}>{children}</h3>;
    },
  };

  return (
    <>
      {cover ? (
        <div className="n-head n-head-cover">
          <TopBar />
          <figure className="n-cover">
            <img src={`${import.meta.env.BASE_URL}blog/${cover.file}`} alt={cover.alt} width={cover.width} height={cover.height} fetchpriority="high" />
          </figure>
        </div>
      ) : (
        <div className="n-head">
          <TopBar onPrint />
          <figure className="n-plate" aria-hidden="true">
            <div className="n-plate-img">
              {meta && <img src={`${import.meta.env.BASE_URL}img/plates/plate-${plateNo}.webp`} alt="" fetchpriority="high" />}
            </div>
            {meta && <figcaption className="n-col">Plate {plate.numeral}. {plate.caption}</figcaption>}
          </figure>
        </div>
      )}

      <main className="n-page">
        <div className="n-layout">
          <article className="n-article">
            {error ? (
              <p className="n-soft">This note couldn't be loaded. <Link to="/blog">See all notes</Link>.</p>
            ) : meta && (
              <>
                <p className="n-date">
                  <time dateTime={meta.date}>{formatDate(meta.date)}</time>
                  {meta.crosspost && <>
                    <span aria-hidden="true"> · </span>
                    Also on <a href={meta.crosspost.url}>{meta.crosspost.site}</a>
                  </>}
                </p>
                <h1 className="n-title"><Title text={meta.title} /></h1>
                <div className="n-prose">
                  <ReactMarkdown remarkPlugins={plugins} components={components}>
                    {content}
                  </ReactMarkdown>
                </div>
              </>
            )}

            <footer className="n-foot">
              <Link to="/blog">← All notes</Link>
              <span>
                <a href="mailto:padia.so@northeastern.edu">padia.so@northeastern.edu</a>
                <span aria-hidden="true"> · </span>
                <a href="mailto:sohampadia10@gmail.com">sohampadia10@gmail.com</a>
              </span>
            </footer>
          </article>

          {headings.length > 0 && (
            <aside className="n-toc" aria-label="Contents">
              <p>Contents</p>
              <nav>
                {headings.map(h => (
                  <a
                    key={h.id}
                    href={`#${h.id}`}
                    className={[h.level === 3 ? 'sub' : '', activeId === h.id ? 'on' : ''].join(' ').trim() || undefined}
                    onClick={e => {
                      e.preventDefault();
                      document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    {quote(h.text)}
                  </a>
                ))}
              </nav>
            </aside>
          )}
        </div>
      </main>
    </>
  );
};
