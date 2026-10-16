import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TopBar, Title, curl, formatDate } from './NotesChrome';

export const BlogIndex = () => {
  const [posts, setPosts] = useState(null);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}blog/posts.json`)
      .then(r => r.json())
      .then(list => setPosts([...list].sort((a, b) => b.date.localeCompare(a.date))))
      .catch(() => setPosts([]));
  }, []);

  return (
    <>
      <TopBar current="notes" />
      <main className="n-page n-index">
        <div className="n-col">
          <h1 className="n-title">Notes</h1>
          {posts && (
            <ol className="n-list">
              {posts.map(post => (
                <li key={post.slug}>
                  <time dateTime={post.date}>{formatDate(post.date)}</time>
                  <h2><Link to={`/blog/${post.slug}`}><Title text={post.title} /></Link></h2>
                  <p>{curl(post.summary ?? post.excerpt)}</p>
                </li>
              ))}
            </ol>
          )}
          {posts?.length === 0 && <p className="n-soft">Nothing here yet.</p>}
        </div>
      </main>
    </>
  );
};
