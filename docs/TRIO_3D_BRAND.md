# Trio 3D Brand Direction

**Status:** Direction approved on Dec 17, 2026; design and implementation pending  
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

- Two-column hero: value proposition and actions on the left, formed 3D mark on the right.
- The mark is the main visual, larger than the feature-card icons but subordinate to the headline.
- Give the artwork clear empty space; do not place copy over detailed parts of the render.
- Keep the existing `Get started` and `Log in` actions visually dominant.
- A small optional caption, **“Three strengths. One team.”**, may sit below the artwork if it does not repeat or crowd the main value proposition.

**Mobile**

- Stack the artwork below the headline, supporting sentence, and actions.
- Use a smaller centered render with a fixed aspect ratio.
- No absolute-positioned piece may overlap the heading, actions, or viewport edges.

### Motion

- Resting state is always the complete, recognizable Trio mark.
- Apply only a slow, low-amplitude float to the whole group: approximately 4–6 px over a 6–8 second loop.
- Do not continuously rotate the logo; constant spinning makes the silhouette harder to recognize.
- Do not make the decorative artwork clickable or require pointer tracking in the MVP.
- Under `prefers-reduced-motion: reduce`, show a completely static formed mark.

The hero uses one composed render, so it has minimal implementation and loading complexity.

## 5. Team Builder: The Formation Moment

The Team Builder uses the same master artwork at a smaller size, with a state-based formation animation.

### Placement

- Put a compact 3D mark beside the **Team Builder** title and description on wide screens.
- On narrow screens, center it above or below the heading without pushing the group controls far down the page.
- Reuse the separated arrangement in the eligible-candidates empty state only if space allows; do not show several large copies on the same screen.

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

- `variant="hero"` renders the single composed image.
- `variant="team-builder"` renders the three stacked piece images.
- A `connectedCount` value from 0 to 3 controls the individual separated/formed CSS classes; suggestion playback advances it one piece at a time.
- The component is decorative by default: `alt=""` and `aria-hidden="true"`; nearby text supplies the meaning.

Use semantic `<picture>`/`<img>` elements, explicit dimensions, and async decoding. The hero image loads eagerly because it is above the fold; the Team Builder assets load with that route.

Styling uses the existing Tailwind/token system plus a small set of component keyframes/custom transforms. No new color system, CSS framework, or JavaScript animation library is needed.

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

- Target **200 KB or less of downloaded 3D imagery per page** at the selected responsive size; AVIF/WebP alternatives must not both download.
- Reserve layout space before images load.
- Avoid a full-viewport transparent canvas much larger than the visible artwork.
- Animate only `transform` and `opacity`; avoid layout-changing animation properties.
- Do not continuously run JavaScript for the MVP float or formation.
- The flat SVG hero remains a usable fallback composition if the 3D renders are not ready by the landing-page freeze.

The budget is checked against actual exported files during implementation; source PNG/Blender files are not shipped to the browser.

## 8. Responsive and Accessibility Rules

- The 3D mark is decorative, never the only explanation of a state.
- No keyboard focus or pointer target is added to a non-interactive image.
- `prefers-reduced-motion` removes floating and formation movement while preserving the correct formed/separated frame.
- Text remains readable at 200% zoom without artwork overlap.
- Check at narrow mobile, tablet, and desktop widths, including long Team Builder result content.
- Transparent artwork must remain legible on `surface`, `raised`, and `soft` placements actually used by the pages.
- Do not rely on the three brand colors alone to communicate eligibility, selection, score, or success.

## 9. Delivery Order

1. **Design proof:** one formed hero render and one separated Team Builder render; approve silhouette, angle, depth, material, and shadow.
2. **Landing P0:** integrate the formed hero image and subtle float into the simple landing page required by the roadmap.
3. **Team Builder polish:** integrate the compact three-piece component and connect `connectedCount` to existing selection/result state, including progressive suggestion playback.
4. **Browser review:** check desktop/mobile composition, reduced motion, image loading, layout stability, and the complete formation flow.
5. **Post-MVP only:** consider real-time drag rotation or other extensions if they add clear value.

Deployment does not wait for real-time 3D. If time is tight, ship the static formed render first and retain the Team Builder formation as the next small polish step.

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
