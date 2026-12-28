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

### Cinematic 3D hero video (`public/images/hogenakkal-hero-3d.mp4`)
- The homepage hero background is a 16:9, 10s, silent, loop-friendly 3D
  video of Hogenakkal Falls (waterfalls, mist, emerald river, coracles,
  slow cinematic push-in), shown at full opacity with
  `hogenakkal-hero-3d-poster.jpg` as poster. It autoplays muted /
  playsInline / loop via `HeroMedia`; under `prefers-reduced-motion`
  the video is hidden and the poster shows instead.
- It is the `DEFAULT_CONTENT` hero media in `src/lib/content.ts`; an
  admin-saved hero image/video URL (Admin > Content) overrides it.
- The earlier interactive Three.js hero (`src/components/hero-3d.tsx`)
  is kept in the codebase but no longer overlaid on the hero, so the
  falls/coracles don't double up over the video.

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

### Interactive 3D world + experience videos (Tideline-style)
- `src/components/explore-3d.tsx`: real-time Three.js Hogenakkal gorge
  (falls, river, coracles, trees, mist) as the **full-screen (100svh)
  homepage opening** under a glass overlay header, with rising title,
  camera push-in, drag to look around with inertia,
  Morning/Sunset/Night buttons relighting the whole scene, hotspot
  buttons jumping to the coracle / fish fry & curry / massage / stay
  video sections, and a Watch film toggle that swaps in the cinematic
  hero video (canvas rendering pauses while it plays). Poster fallback
  if WebGL fails; static frame under `prefers-reduced-motion`.
- Guided journey strip on home: 1 Explore the falls -> 2 Choose your
  experience -> 3 See it before you book (video panels) -> 4 Book.
- `src/components/video-panel.tsx`: `ExperienceVideo` (plays only while
  on screen, poster + reduced-motion safe), `ExperiencePanel` home
  sections, and `PageVideoHero` header bands. Videos in
  `public/images/`: coracle, fish fry & curry, cottage and massage
  (`hogenakkal-*-3d.mp4` + `-poster.jpg`), used on home, `/packages`,
  `/custom-trip`, `/login` (+register tab) and `/become-vendor`.
- Dashboards (`/account`, `/vendor`, `/admin`) get clean 3D depth via
  `.depth-card` on shared `Card`/`Stat` components — no heavy video.

Booking, auth, database, i18n and admin/vendor logic were not changed.
