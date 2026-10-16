import React from 'react';
import { Link } from 'react-router-dom';

// Captions for the homepage plates, by plate number (index.html, .captions).
// A post's `plate` in posts.json picks its header strip: public/img/plates/plate-<n>.webp
export const PLATES = {
  1: { numeral: 'I', caption: 'A neuron, or a pressed specimen.' },
  2: { numeral: 'II', caption: 'A sunflower, and a pond that tells it what it wants to hear.' },
  3: { numeral: 'III', caption: 'Faint paths, and one strong direction.' },
  4: { numeral: 'IV', caption: 'A measuring dial, being steered.' },
  5: { numeral: 'V', caption: 'A whisper, coming apart into tokens.' },
  6: { numeral: 'VI', caption: 'A lantern, and the lights around it.' },
  7: { numeral: 'VII', caption: 'A dumb pirate cat.' },
};

// posts.json dates are YYYY-MM-DD; format in UTC so they don't slip a day west of Greenwich
export const formatDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
  });

// Curly quotes and apostrophes. A quote opens after a space or opening punctuation
// when text follows it; everything else closes.
export const curl = (s) => s
  .replace(/(^|[\s([{\u2013\u2014])"(?=\S)/g, '$1\u201C').replace(/"/g, '\u201D')
  .replace(/([\s([{\u2013\u2014])'(?=\w)/g, '$1\u2018').replace(/'/g, '\u2019');

// remark plugin: curl the quotes in prose text (code and inline code are separate node types)
export const remarkCurlQuotes = () => (tree) => {
  const walk = (node) => {
    if (node.type === 'text') node.value = curl(node.value);
    node.children?.forEach(walk);
  };
  walk(tree);
};

// A title with curled quotes that never breaks inside a hyphenated word ("pro-human")
export const Title = ({ text }) =>
  curl(text).split(/(\S+-\S+)/).map((part, i) =>
    i % 2 ? <span key={i} className="nowrap">{part}</span> : part);

// Same bar as the homepage. Plain <a> for "/", which is outside this app.
export const TopBar = ({ onPrint = false, current }) => (
  <header className={onPrint ? 'n-top on-print' : 'n-top'}>
    <a className="name" href="/">Soham Padia</a>
    <span className="n-top-links">
      <Link to="/blog" aria-current={current === 'notes' ? 'page' : undefined}>Notes</Link>
      <a href="mailto:padia.so@northeastern.edu">Email</a>
      <a href="https://github.com/soham-padia">GitHub</a>
      <a href="https://linkedin.com/in/soham-padia">LinkedIn</a>
    </span>
  </header>
);
