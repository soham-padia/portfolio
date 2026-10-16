// Renders the site's images from the homepage's own cyanotype shader:
//   public/img/plates/plate-<n>.webp   header strips for the notes pages (brushed transparent edge)
//   public/img/share/plate-<n>.jpg     1200x630 link-preview cards, captioned like the homepage
//   public/img/icon/*.png              favicon and touch icon (Plate I, the specimen)
//   public/img/proof.webp              the homepage's loading screen: a small proof of Plate VII, the cat
// The shader and the Plate V drawing are read straight out of index.html, so
// re-run this after changing either.
//
//   npm i --no-save playwright-core && node scripts/render-art.cjs
//
// Uses the installed Google Chrome (set CHROME=/path/to/chrome to override).
const { chromium } = require('playwright-core');
const { readFileSync, writeFileSync, mkdirSync } = require('fs');
const { join } = require('path');

const root = join(__dirname, '..');
const html = readFileSync(join(root, 'index.html'), 'utf-8');
const img = join(root, 'public', 'img');

// Captions as on the homepage (index.html, .captions)
const captions = [...html.matchAll(/<span class="cap" data-i="(\d)">([^<]*)<\/span>/g)].map(m => m[2]);
if (captions.length !== 7) throw new Error('expected 7 plate captions in index.html');

let frag = html.match(/const FRAG = `([\s\S]*?)`;/)[1];
const drawWhisper = html.slice(html.indexOf('function drawWhisper(S){'), html.indexOf('let whTex'));

// Off-page modes: uMode 2 drops the legibility wash for a text column; uThick fattens
// the plate's shapes (for small icons); uSand scales the sand wash; uEdge brushes
// the edge out to transparent, 1 along the bottom so a strip sinks into the paper,
// 2 all round for the proof.
const patch = (from, to) => {
  if (!frag.includes(from)) throw new Error('shader changed; update render-art.cjs: ' + from);
  frag = frag.replace(from, to);
};
patch('uniform sampler2D uWhisper;', 'uniform sampler2D uWhisper; uniform float uThick; uniform float uSand; uniform float uEdge;');
patch('float legib = (uMode < 0.5)', 'float legib = (uMode > 1.5) ? 0.0 : (uMode < 0.5)');
patch('float d = mix(scene(sa, pw), scene(sb, pw), k);', 'float d = mix(scene(sa, pw), scene(sb, pw), k) - uThick;');
patch('* (1.0 - legib*0.88);', '* (1.0 - legib*0.88) * uSand;');
patch('gl_FragColor = vec4(outc, 1.0);',
  'float brush = fbm(vec2(uv.x*6.0, uv.y*1.5) + 21.0) - 0.5 + (fbm(vec2(uv.x*28.0, uv.y*3.0) + 5.0) - 0.5)*0.35;\n' +
  '  vec2 e = abs(uv - 0.5)*2.0;\n' +
  '  float round = (1.0 - smoothstep(0.42, 0.86, length(uv - 0.5)*2.0 + (fbm(uv*4.0 + 11.0) - 0.5)*0.45 + (fbm(uv*22.0 + 3.0) - 0.5)*0.1))\n' +
  '    * (1.0 - smoothstep(0.88, 1.0, max(e.x, e.y)));\n' +
  '  gl_FragColor = vec4(outc, uEdge > 1.5 ? round : uEdge > 0.5 ? smoothstep(0.1, 0.27, uv.y + brush*0.3) : 1.0);');

const page = `<!doctype html>
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@1,400&display=block" rel="stylesheet">
<canvas id="c"></canvas><script>
${drawWhisper}
const FRAG = ${JSON.stringify(frag)};
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl', { antialias:false, alpha:true, premultipliedAlpha:false, preserveDrawingBuffer:true });
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x);
  if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
const prog = gl.createProgram();
gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }'));
gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
gl.linkProgram(prog); gl.useProgram(prog);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawWhisper(1024));
gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
const U = n => gl.getUniformLocation(prog, n);

// Draw plate i (0-based) at w x h; centre in pixels from the top-left, scale in pixels per unit
function draw({ w, h, i, cx = w / 2, cy = h / 2, sc, thick = 0, sand = 1, edge = 0 }){
  canvas.width = w; canvas.height = h;
  gl.viewport(0, 0, w, h);
  gl.uniform2f(U('uRes'), w, h);
  gl.uniform1f(U('uTime'), 0);
  gl.uniform1f(U('uA'), i);
  gl.uniform1f(U('uB'), (i + 1) % 7);
  gl.uniform1f(U('uK'), 0);
  gl.uniform2f(U('uCenter'), cx, h - cy);
  gl.uniform1f(U('uScale'), sc);
  gl.uniform1f(U('uMode'), 2);
  gl.uniform1f(U('uThick'), thick);
  gl.uniform1f(U('uSand'), sand);
  gl.uniform1f(U('uEdge'), edge);
  gl.uniform1i(U('uWhisper'), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return canvas;
}
// Downscale by halving, for a clean small image
function shrink(src, w, h){
  let cur = src;
  while (cur.width / 2 >= w){
    const c = document.createElement('canvas'); c.width = cur.width / 2; c.height = cur.height / 2;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, c.width, c.height); cur = c;
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w, h);
  return c;
}

window.strip = (i) => draw({ w: 2720, h: 800, i, sc: 800 * 0.46, edge: 1 }).toDataURL('image/webp', 0.82);

// Link preview: the plate at 2x, shrunk to 1200x630, with its caption bottom-left
window.card = async (i, caption) => {
  await document.fonts.load('italic 25px "EB Garamond"');
  const big = draw({ w: 2400, h: 1260, i, sc: 1260 * 0.42 });
  const c = shrink(big, 1200, 630), x = c.getContext('2d');
  x.font = 'italic 25px "EB Garamond"'; x.fillStyle = '#B6C8D3';
  x.shadowColor = 'rgba(4,12,22,.6)'; x.shadowBlur = 14; x.shadowOffsetY = 1;
  x.fillText(caption, 56, 630 - 44);
  return c.toDataURL('image/jpeg', 0.86);
};

// Loading screen: Plate VII with little sand, its edge brushed away all round
window.proof = () => shrink(draw({ w: 800, h: 800, i: 6, cx: 378, cy: 383, sc: 800 * 0.33, sand: 0.12, edge: 2 }), 400, 400).toDataURL('image/webp', 0.7);

// Icon: Plate I with fattened branches and little sand, so it still reads at 16px
window.icon = (size) => shrink(draw({ w: 512, h: 512, i: 0, cx: 512 * 0.52, cy: 512 * 0.48, sc: 512 * 0.5, thick: 0.035, sand: 0.25 }), size, size).toDataURL('image/png');
</script>`;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const tab = await browser.newPage();
  const errors = [];
  tab.on('pageerror', e => errors.push(e.message));
  await tab.setContent(page, { waitUntil: 'networkidle' });
  if (errors.length) throw new Error(errors.join('\n'));

  const save = (dir, name, url) => {
    mkdirSync(join(img, dir), { recursive: true });
    writeFileSync(join(img, dir, name), Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', join('public/img', dir, name));
  };
  for (let i = 0; i < 7; i++) {
    const caption = captions[i];
    save('plates', `plate-${i + 1}.webp`, await tab.evaluate(n => window.strip(n), i));
    save('share', `plate-${i + 1}.jpg`, await tab.evaluate(([n, c]) => window.card(n, c), [i, caption]));
  }
  save('', 'proof.webp', await tab.evaluate(() => window.proof()));
  for (const [name, size] of [['icon-32.png', 32], ['icon-192.png', 192], ['apple-touch-icon.png', 180]]) {
    save('icon', name, await tab.evaluate(s => window.icon(s), size));
  }
  await browser.close();
})();
