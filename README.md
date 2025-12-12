# simplevote (static React + Firebase)

Single-page judge portal for hackathon scoring. React 18 and Firebase Web SDK load from CDNs; Tailwind CSS and Babel are used in the browser so no build step is required.

## Run locally
1) Update the `firebaseConfig` in `vote.js` with your Firebase project keys.
2) Start a simple server from the repo root (avoid `file://` module issues): `npx serve .` or `python -m http.server 4173`.
3) Open the printed localhost URL; sign in anonymously happens automatically.

## Deploy to GitHub Pages
- Push `main` (or your chosen branch) and enable Pages to serve from the root (`/`) in repo settings. No build pipeline needed because everything is static.

## Deploy to GitLab Pages
- Included `.gitlab-ci.yml` publishes the static site. Push to `main`; the `pages` job copies `index.html` and `vote.js` into the `public` artifact for Pages.

## Tech notes
- React 18 (esm.sh) with StrictMode, Firebase Web SDK v10.14 (app/auth/firestore), Tailwind via CDN, Lucide React icons via esm.sh, Babel standalone for JSX transpilation in the browser.
- Firestore collection: `hackathon_scores` documents keyed by `${judge}-${teamNoSpaces}` storing criteria scores and a weighted total. Leaderboard is computed client-side and sortable by total/business/AI averages.
