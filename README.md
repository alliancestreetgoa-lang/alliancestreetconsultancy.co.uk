# alliancestreetconsultancy.co.uk

UAE company formation site for UK business owners. Vite, TypeScript, GSAP and Lenis.

- `npm install`, then `npm run dev` to work locally, `npm run build` to build into `dist`.
- Home page: `index.html`. Guides: `content/guides.mjs`. `scripts/pages.mjs` generates the guide pages, sitemap, robots and llms files on every build, so do not edit those by hand.
- Opening film: `public/film/v3`. `d.bin` and `m.bin` are the 600-frame film for desktop and phones, `k` holds the 4K pictures shown when scrolling rests, `d` and `m` are backups for browsers without video decoding. Built by the scripts in `scripts/film` (the 4K source clips are kept offline).
- `node scripts/smooth.mjs <url> <out dir>` checks that the film never freezes while scrolling.
- Every push to `main` deploys to GitHub Pages.
