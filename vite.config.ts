import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
// @ts-ignore plain JS module
import { generate, schema, guideCards } from './scripts/pages.mjs';

const input = generate();
// "/" on our own domain; "/<repo>/" on the github.io address. The deploy workflow passes it in.
const base = (process.env.BASE_PATH || '').replace(/\/$/, '') + '/';
export default defineConfig({
  base,
  appType: 'mpa',
  // Frame counts of public/film/v2: [desktop, phone].
  define: { __FRAMES__: '[169,113]' },
  build: { rolldownOptions: { input } },
  plugins: [{
    name: 'base-links',
    transformIndexHtml: {
      order: 'post',
      handler(html: string) {
        if (base === '/') return html;
        // Vite moves its own assets; page links and picture sets are moved here. The temporary address stays out of search.
        const fix = (u: string) => (u.startsWith('/') && !u.startsWith('//') && !u.startsWith(base) ? base + u.slice(1) : u);
        return html
          .replace(/(\s(?:href|src)=")([^"]*)"/g, (_, a, u) => `${a}${fix(u)}"`)
          .replace(/(\s(?:srcset|imagesrcset)=")([^"]*)"/g, (_, a, v) => `${a}${v.split(',').map((x: string) => fix(x.trim())).join(', ')}"`)
          .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex">');
      },
    },
  }, {
    name: 'seo',
    transformIndexHtml: {
      order: 'pre',
      handler(html: string, ctx: { path: string }) {
        const path = ctx.path.replace(/index\.html$/, '');
        const footer = readFileSync('index.html', 'utf8').match(/<footer class="foot">.*?<\/footer>/s)![0];
        const out = html.replace('<!--footer-->', () => footer).replace('<!--guides-->', () => guideCards());
        return path.includes('404') ? out : out.replace('</head>', () => `<script type="application/ld+json">${schema(out, path)}</script>\n</head>`);
      },
    },
  }],
});
