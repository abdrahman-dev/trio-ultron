# Trio 3D Brand Direction

**Status:** Direction approved on Dec 17, 2026; production Landing implementation completed locally on Dec 18, 2026

**Initial scope:** Landing page hero and Team Builder  
**Priority:** Part of the Landing P0 polish and Team Builder presentation; it must not delay deployment or the core demo

## 1. Decision

Trio's 3D element is **the existing Trio mark itself**, not a student character, cubes, crystals, or a new mascot.

The three existing colored paths become three shallow, rounded 3D pieces. Their depth, lighting, and movement add dimension while their original silhouette and arrangement keep the brand recognizable.

The idea behind the treatment is:

> **Three distinct strengths. One Trio.**

The three pieces can separate and come together, making the same mark express three individuals forming one team.

This document adds a brand treatment, not a second visual identity. The existing flat SVG remains the header, navigation, favicon, and small-size logo. This treatment is the approved exception to the flat-only rule in `UI_UX_ADDENDUM.md` §10: the exception applies only to the 3D artwork (natural lighting gradients are part of the render); all other Landing elements and workspace surfaces remain flat.

## 2. Design Principles

1. **Recognizably Trio before it is recognizably 3D.** The front/resting view must preserve the current mark's proportions and interlocking silhouette.
2. **Decoration supports the product story.** Formation communicates teaming; it is not random floating geometry.
3. **The interface stays quiet.** Analytics, planning, tables, forms, and Dashboard workflows retain the existing flat surfaces and compact hierarchy.
4. **Lightweight by default.** The MVP uses rendered images and CSS motion, not a real-time 3D engine.
5. **Motion is optional.** Content and controls never depend on animation, pointer movement, or WebGL.
6. **Light theme ships first.** Dark-theme rendering can be refined later; it is not an additional MVP gate.

## 3. The Master 3D Mark

### Geometry

- Start from the three exact paths in `assets/brand/trio-mark-color.svg`.
- Extrude each path into a shallow solid rather than turning it into a thick inflatable shape.
- Add a small, consistent bevel and smooth normals so highlights follow the existing curves.
- Preserve the negative spaces and overlaps that make the flat mark recognizable.
- Avoid sharp low-poly facets: the desired character is friendly and precise, not crystalline or toy-block-like.

### Color and material

Use the three colors already present in the mark:

| Piece | Source color |
|---|---:|
| Primary | `#004EEB` |
| Cyan | `#0EA5C4` |
| Mid blue | `#2563D6` |

These are brand artwork colors. Lighting may naturally produce lighter and darker pixels, but this does not introduce new UI tokens.

Use a smooth **satin enamel / molded plastic** material:

- soft highlights rather than mirror reflections;
- no glass transparency, chrome, neon, glitter, or realistic fabric;
- enough roughness to keep the original colors clear;
- no texture, text, faces, or symbols added to the pieces.

### Camera and lighting

- Use an orthographic, slightly elevated three-quarter camera.
- Keep the angle restrained: depth should be visible without distorting the logo into a new shape.
- Use one large soft key light, gentle fill, and a subtle rim light.
- Render a soft contact shadow beneath the group, with a transparent background.
- Do not bake a page background, glow, gradient panel, or decorative scenery into the image.

The 3D render may contain natural lighting gradients. The **Landing page itself still follows the flat-color/no-CSS-gradient rule** in `UI_UX_ADDENDUM.md` §10.

### Required views

Produce one master scene with two arrangements:

1. **Formed:** the normal Trio mark, used in the hero and successful team states.
2. **Separated:** the same three pieces moved slightly apart along clear directions, used before a team is complete.

Both arrangements use the same camera, lighting, scale, and material. The separated view must still read as three parts of one mark, not three unrelated objects.

## 4. Landing Page Hero

### Composition

**Desktop**

- Two-column hero inside the `1160px` shell: headline, supporting sentence, actions, and student note on the left; the formed 3D mark on the right, slightly oversized and offset toward the right edge.
- The mark is the main visual while the headline stays visually dominant; keep clear space between copy and artwork.
- Keep the primary `Start training` (or `Open dashboard` when signed in), ghost `See how it works`, and header auth actions visually dominant.
- Do not place a moving canvas, code background, or repeated cards behind the mark; only a subtle radial blue glow sits behind it.

**Mobile**

- Stack the artwork below the headline, supporting sentence, actions, and note.
- Center the mark responsively (up to about 500px on tablet, full shell width on phones) with a fixed aspect ratio.
- No piece may overlap the heading, actions, or viewport edges, including while separated on pointer interaction.

### Motion

- Resting state is always the complete, recognizable Trio mark.
- On load, the three pieces assemble once (~900ms, staggered about 120ms apart) and then hold; after assembly only a slow, low-amplitude float (~6–8px over about 8 seconds) and soft glow animate the group. Do not continuously rotate the logo.
- On fine pointers only (`pointer: fine`, never under reduced motion), pointer movement over the hero adds a gentle whole-mark perspective tilt and per-piece translation/rotation. While the pointer is over the artwork, the pieces separate slightly along distinct directions; they settle smoothly back on leave. A single `requestAnimationFrame` loop runs only while those values are changing and stops once settled.
- The artwork is decorative and not clickable; pointer reaction is never required to understand the page. Coarse pointers keep the assembled mark and gentle CSS float.
- Under `prefers-reduced-motion: reduce`, show a completely static formed mark and disable intro, float, glow, tilt, and per-piece motion.
- Do not add a canvas or animation layer behind the hero artwork.

The hero uses one inline-SVG render, so it needs no rendered image downloads or runtime 3D library.

## 5. Team Builder: The Formation Moment

The Team Builder uses the same master artwork at a smaller size, with a state-based formation animation.

### Placement

- In the production demo, the mark is the centerpiece of a blue-wash formation stage on the left side of a two-column Team Builder demo card; the title, candidate controls, result, and real-handle form sit in the right column.
- At 960px and below the stage stacks centered above the controls with a smaller mark, without pushing the controls far down the page.
- Show only one large Team Builder formation instance on the landing page.

### Behavior

| Product state | Artwork state |
|---|---|
| No members selected | All three pieces separated |
| First member selected | The first piece joins the formed position; the other two remain separated |
| Second member selected | The second piece joins; one remains separated |
| Third member selected | The final piece joins and the Trio mark becomes complete |
| Successful suggested team returned | The three pieces join **one by one**, ending in the formed Trio mark |
| Successful manual team score returned | Formed Trio mark |
| Fewer than three eligible candidates / insufficient suggestion | Pieces remain separated |
| A member is deselected, or the group changes | Each piece returns to the state matching the current selection |

- Each individual formation should take roughly **450–600 ms** with a gentle ease-out.
- Each piece follows a short translation/rotation path from its separated position to its formed position.
- A suggested team may stagger the three joins by approximately **300–400 ms** so the formation reads clearly as one member at a time.
- Piece order represents selection order, not a permanent color-coded member identity or skill.
- After formation, hold the mark still. Do not loop an assembly animation or spin it behind the score.
- The existing **“N of 3 selected”**, result title, member names, score, and reason remain the authoritative state indicators.
- The animation never delays the API request, disables a control, or changes Team Builder scoring.

This creates a meaningful demo moment: every selected member visibly adds one strength, the third member completes the Trio mark, and a successful suggestion assembles the same identity progressively.

### Optional result treatment

A small formed mark may appear beside the result-card score, but only one animated/header instance is needed for the MVP. Prefer reusing the header formation over adding another large illustration.

## 6. Additional Ideas, Not Initial Scope

These are coherent extensions of the same asset, not new MVP requirements:

1. **How-it-works strip:** use three static crops of the individual pieces beside Analyze, Practice, and Train, then the formed mark beside Team up.
2. **Static social image:** use the formed 3D mark in the future open-graph image while retaining the flat lockup for small brand placements.
3. **Empty states:** use a small separated mark for team-related empty states only; avoid placing 3D artwork throughout dense data pages.
4. **Interactive rotation:** after the MVP, allow an optional drag-to-rotate view using the same master model. Load it only on user intent and keep the rendered image as the default/fallback.

Do not add 3D charts, 3D buttons, a full-page animated background, student avatars, or a separate 3D object for every feature.

## 7. MVP Implementation Approach

### 7.1 Author and export once

Use Blender or an equivalent authoring tool to create the master scene. Blender is a **design-time tool only**; the browser does not load Blender, an editor embed, or a 3D scene runtime.

1. Import/trace the three SVG paths without redrawing their proportions by eye.
2. Extrude, bevel, light, and position them according to section 3.
3. Approve one formed preview and one separated preview before producing all exports.
4. Export transparent **AVIF with WebP fallback** images.
5. Keep the editable scene with the design source files if practical; only optimized renders enter the client bundle.

Suggested runtime asset location:

```text
client/src/assets/brand/
├── trio-mark-3d-hero.avif
├── trio-mark-3d-hero.webp
├── trio-mark-3d-part-1.avif
├── trio-mark-3d-part-1.webp
├── trio-mark-3d-part-2.avif
├── trio-mark-3d-part-2.webp
├── trio-mark-3d-part-3.avif
└── trio-mark-3d-part-3.webp
```

For Team Builder, export the three formed pieces on the **same transparent canvas**. Stack them in the client and use CSS transforms to reach their separated positions. This preserves alignment and avoids maintaining unrelated composed/separated renders.

Recommended export sizes:

- Hero: approximately `1024 × 1024`, displayed responsively below that size.
- Team pieces: approximately `512 × 512` each on an identical canvas.
- Include explicit image width/height or an aspect-ratio wrapper to prevent layout shift.

### 7.2 One reusable React component

Add one TypeScript component, conceptually:

```text
client/src/components/ui/TrioMark3D.tsx
```

Its responsibility is only artwork and presentation:

- `variant="hero"` renders the three-piece hero mark with per-piece wrappers for pointer motion.
- `variant="builder"` renders the same three pieces in the formation frame.
- A `connectedPieces` boolean array (one entry per candidate) controls each piece's separated/connected CSS class; suggestion playback advances it one piece at a time.
- The inline SVG carries `role="img"` and a descriptive `aria-label`; nearby text still supplies the meaning of the team state.

If raster exports are ever adopted, use semantic `<picture>`/`<img>` elements, explicit dimensions, and async decoding. The hero image would load eagerly because it is above the fold; the Team Builder assets would load with that route.

Styling uses the existing Tailwind/token system plus a small set of component keyframes/custom transforms. No new color system, CSS framework, or JavaScript animation library is needed.

**Production implementation (Dec 18):** `client/src/features/landing/TrioMark.tsx` uses the approved SVG paths as layered inline SVG artwork, so the browser downloads no raster 3D images. `connectedPieces` reflects each selected candidate independently; Team Builder formation transitions are CSS-only. The hero adds a one-time piece assembly, gentle CSS float, and (on fine pointers, outside reduced motion) pointer-driven tilt plus per-piece parallax/separation through CSS custom properties updated by one short-lived `requestAnimationFrame` loop. There is no canvas behind the hero. The separate problem-graph canvases use the same brand colors and pause drawing while offscreen. The raster export guidance below remains a fallback option, not an additional shipped asset set.

### 7.3 No new MVP runtime dependency

The first implementation requires:

- no WebGL canvas;
- no GLB/GLTF download;
- no render loop;
- no Three.js/React Three Fiber/Spline runtime;
- no backend or database changes;
- no change to Team Builder API responses or formulas.

Image delivery and CSS transforms provide the visual differentiator while keeping the low-resource deployment and demo path simple.

### 7.4 Performance budget

- Target **200 KB or less of downloaded 3D imagery per page** at the selected responsive size if raster exports are ever adopted; AVIF/WebP alternatives must not both download.
- Reserve layout space before images load.
- Avoid a full-viewport transparent canvas much larger than the visible artwork (the production hero has no canvas at all).
- Animate only `transform` and `opacity`; avoid layout-changing animation properties.
- Hero intro, float, glow, and Team Builder formation are CSS-only. The hero pointer effect uses one `requestAnimationFrame` loop only while pointer values are smoothing, is limited to fine pointers, and stops when settled; no continuous render loop, JavaScript animation library, or runtime 3D library is used.
- The layered inline SVG hero is the shipped composition; the static flat SVG hero remains a usable fallback if richer rendered artwork is not shipped.

The budget is checked against actual exported files during implementation; source PNG/Blender files are not shipped to the browser.

## 8. Responsive and Accessibility Rules

- The 3D mark is decorative, never the only explanation of a state.
- No keyboard focus or pointer target is added to a non-interactive image.
- `prefers-reduced-motion` removes hero intro/float/glow/pointer motion, scroll reveals, and formation movement while preserving the correct formed/separated frame.
- Pointer tilt/separation is limited to fine pointers; touch input keeps the complete mark without requiring hover.
- Text remains readable at 200% zoom without artwork overlap.
- Check at narrow mobile, tablet, and desktop widths, including long Team Builder result content.
- Transparent artwork must remain legible on `surface`, `raised`, and `soft` placements actually used by the pages.
- Do not rely on the three brand colors alone to communicate eligibility, selection, score, or success.

## 9. Delivery Order

**Status (Dec 18, 2026):** steps 1–4 are implemented locally with layered inline SVG paths instead of raster exports; owner visual approval and production deployment remain separate steps.

1. **Design proof:** one formed hero render and one separated Team Builder render; approve silhouette, angle, depth, material, and shadow.
2. **Landing P0:** integrate the formed hero image and subtle float into the simple landing page required by the roadmap.
3. **Team Builder polish:** integrate the compact three-piece component and connect `connectedPieces` to existing selection/result state, including progressive suggestion playback.
4. **Browser review:** check desktop/mobile composition, reduced motion, image loading, layout stability, and the complete formation flow.
5. **Post-MVP only:** consider real-time drag rotation or other extensions if they add clear value.

Deployment does not wait for raster rendering or real-time 3D. The inline SVG hero and formation are already integrated locally; production release remains a separate deployment step.

## 10. Acceptance Checklist

- [ ] The resting artwork is immediately recognizable as the existing Trio mark.
- [ ] The three SVG path shapes and three original colors are preserved.
- [ ] No character, cube, crystal, face, icon, or unrelated decorative object was introduced.
- [ ] Landing hero works in desktop and stacked mobile layouts without hiding the CTA.
- [ ] Team Builder starts fully separated, joins one piece per selected member, completes at three, and assembles progressively for a successful suggestion.
- [ ] Insufficient candidates do not show a falsely completed team state.
- [ ] Existing Team Builder text, controls, requests, score, and reason remain unchanged.
- [ ] Reduced-motion users receive static correct states.
- [ ] Images have reserved dimensions, transparent backgrounds, and optimized AVIF/WebP delivery.
- [ ] No new runtime 3D dependency or backend change was introduced for the MVP.
- [ ] Dashboard, Analytics, Problem Hub, plans, and forms retain their current information-first presentation.
