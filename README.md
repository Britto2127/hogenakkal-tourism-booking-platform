# hogenakkal-tourism-booking-platform

Tourism booking platform for Hogenakkal Falls — coracle rides, fish fry &
fish curry / food, oil massage, sightseeing, rooms & cottages, packages,
vendors, admin and bookings. Next.js 16 (App Router) + React 19 +
Tailwind CSS 4 + TypeScript, Drizzle ORM / PostgreSQL.

## Run locally (VS Code)

```bash
npm install
npm run dev
```

Then open http://localhost:3000

Other scripts:

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run build       # production build
npm run start       # serve the production build
```

Copy your environment values (for example `DATABASE_URL`, `AUTH_SECRET`)
into `.env.local` — never commit real secrets. Without a database the
homepage falls back to built-in default content and empty listings.

## 3D design upgrade

The homepage now has a genuinely 3D-feeling, performant design layer.
No new dependencies were added — it uses the `three` and `gsap` packages
already in `package.json` (three.js for WebGL, CSS transforms for cards).

### Interactive Three.js hero (`src/components/hero-3d.tsx`)
- Stylised Hogenakkal gorge rendered in WebGL on a transparent canvas
  above the existing hero photo/video: layered rocky cliffs, animated
  waterfall sheets, a moving river surface, drifting mist/spray particles,
  floating coracles that bob and slowly spin, depth fog and warm lighting.
- Mouse parallax (camera + scene tilt) with gentle idle motion. The canvas
  is `pointer-events: none` and `aria-hidden`, so headline, CTAs and links
  stay readable and fully clickable/tappable on top of the scrim.
- three.js is imported lazily in an effect, so it does not block first
  paint/LCP; the existing photo/video is the poster and fallback.
- Pixel ratio is capped (1.75 desktop / 1.5 touch), rendering pauses when
  the hero is off-screen or the tab is hidden, resize is handled, and all
  geometries/materials/textures are disposed on unmount.
- `prefers-reduced-motion` renders one static frame; if WebGL is
  unavailable the canvas removes itself and the photo hero shows as before.

### 3D tilt cards (`src/components/tilt-card.tsx`)
- Reusable pointer-tracked tilt wrapper: rotateX/rotateY with a moving
  glare highlight and `preserve-3d`, so inner elements can float with the
  `.tilt-layer-sm/md/lg` translateZ utilities in `globals.css`.
- Applied to homepage explore cards, package cards, cottage cards and
  fish-shop cards. Link semantics, hrefs and focus-visible rings are
  preserved; keyboard focus gets a gentle lift instead of tilt.
- Tilt only runs for mouse/pen pointers and is disabled on touch devices
  and for `prefers-reduced-motion`.

### Depth & parallax polish (`src/app/globals.css`)
- `preserve-3d` / perspective utilities, layered elevation shadows
  (`.depth-shadow`, `.section-depth`, `.stats-slab`), 3D-feeling primary
  buttons (`.btn-3d`, `.btn-3d-glass`) with pressed/hover states, a
  staggered 3D photo stack in the About gallery (`.gallery-3d`), and a
  layered-glow trust panel (`.trust-depth`). Dark theme shadows are
  handled alongside the existing dark-mode overrides.
- All 3D motion is disabled under `prefers-reduced-motion`, and no content
  is hidden if JavaScript or WebGL fails.

Booking, auth, database, i18n and admin/vendor logic were not changed.
