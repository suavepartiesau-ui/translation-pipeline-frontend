# Global Doc Pipeline — Front-end

React + Vite. Implements the four stages from the process-flow diagram:
Upload → Languages → Approve → Results. Talks to the backend in
`translation-api/` via `API_CONTRACT.md`.

## Runs in demo mode out of the box

No backend required to see it working. Without `VITE_API_BASE_URL` set,
the app uses an in-browser mock (`src/api.js`) that simulates job
creation, approval, and a realistic staggered completion — same shapes
the real API returns, so nothing about the UI changes when you switch
to the real backend later. A banner at the top says "Demo mode" so it's
never mistaken for live data.

## View it locally right now

```bash
npm install
npm run dev
```

Opens at `http://localhost:5173`.

## Deploy to Netlify tonight

**Fastest path — drag and drop:**
```bash
npm install
npm run build
```
Then go to https://app.netlify.com/drop and drag the `dist/` folder in.
You'll get a live URL in under a minute, still in demo mode.

**Git-connected path (better for iterating):**
1. Push this folder to a GitHub repo.
2. Netlify → Add new site → Import an existing project → pick the repo.
3. Netlify will detect `netlify.toml` and use `npm run build` / `dist`
   automatically.

## Connecting the real backend later

Once `translation-api/` is deployed (Railway, per its own README):
1. In Netlify: Site settings → Environment variables → add
   `VITE_API_BASE_URL` = your backend's URL.
2. Trigger a redeploy.
3. The demo-mode banner disappears and every action hits the real API —
   no code changes needed, since `src/api.js` exposes the same function
   shapes for both mock and real modes.

## Design notes

- Stage-rail colors (blue / teal / purple / pink) are pulled directly
  from the process-flow diagram's own swimlane colors, so the app reads
  as a continuation of that artifact rather than a new palette.
- The "APPROVED" stamp on the approval screen and the script-specimen
  cards on the results screen (each showing a real translated word in
  its native script) are the two intentional design moments — everything
  else stays quiet so those land.
- Respects `prefers-reduced-motion`; stage rail collapses to a horizontal
  scroller under 760px.
