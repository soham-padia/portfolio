// src/App.jsx
// The homepage is the static index.html; this app only serves the blog (blog.html).
import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { BlogIndex } from './components/blog/BlogIndex';
import { BlogPost } from './components/blog/BlogPost';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/blog" element={<BlogIndex />} />
        <Route path="/blog/:slug" element={<BlogPost />} />
      </Routes>
    </BrowserRouter>
  );
}
