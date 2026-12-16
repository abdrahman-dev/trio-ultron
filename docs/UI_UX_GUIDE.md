# Trio UI/UX Guide

**Version:** 1.0  
**Status:** Project UI reference  
`UI_UX_ADDENDUM.md` extends and overrides this guide where they conflict.  
Light theme is the default shipped theme; dark theme tokens are defined, but dark mode is P1.  
**Product context:** Competitive programming platform for students and coaches  
**Primary source:** This guide is self-contained.

---

## 1. Purpose and design direction

This document defines the visual language and reusable interface patterns for Trio. It consolidates the supplied reference implementation into rules that can be followed when designing or implementing project screens.

Trio should feel like a focused, technical workspace for competitive programming. The reference combines:

- A restrained blue-led brand identity.
- Neutral, low-noise surfaces that keep dense information readable.
- Clear typography hierarchy, with a distinct technical typeface for IDs and code.
- Compact, consistent controls with predictable interaction states.
- Data patterns designed for statistics, tables, progress, and multi-series charts.
- Both light and dark themes, using equivalent semantic roles rather than simply inverting the page (dark mode is P1; the light theme ships first and is the only theme that must be fully verified).

The reference describes the visual language for a platform serving **students and coaches**. It does not define every product workflow or every application page. Do not treat unspecified workflows as established design requirements.

### Core principles

1. **Clarity before decoration.** Prioritize readable problem information, statuses, metrics, and actions.
2. **Consistent semantics.** A token or component should keep the same meaning throughout the product and across themes.
3. **Visible interaction states.** Default, hover, focus, and disabled states must be intentional, not accidental browser leftovers.
4. **Accessible communication.** Pair semantic colors with text or icons. Do not make color the only carrier of meaning.
5. **Data readability.** Charts and tables must remain interpretable when colors are similar or unavailable.
6. **Responsive structure.** Preserve hierarchy and usable controls on narrow screens; allow navigation and grouped content to wrap or stack.

---

## 2. Visual identity

### 2.1 Brand colors

| Role | Light theme | Dark theme | Usage |
|---|---:|---:|---|
| Primary | `#004EEB` | `#579EFF` | Main actions, active navigation, links, focus indicators, key emphasis |
| Secondary | `#855600` | `#FFC247` | Secondary emphasis and warning-adjacent accents |

The primary blue is the main interaction color. Use it consistently for primary actions, selected navigation, active tabs, progress fills, and links. The secondary gold/brown is an accent, not a replacement for the primary action color.

### 2.2 Neutral palette

The neutral scale has ten steps. The order is light-to-dark in both themes; the role of a step changes with the active theme.

| Token | Light theme | Dark theme |
|---|---:|---:|
| Neutral 50 | `#F8FAFC` | `#F1F5F9` |
| Neutral 100 | `#F1F5F9` | `#E2E8F0` |
| Neutral 200 | `#E2E8F0` | `#CBD5E1` |
| Neutral 300 | `#CBD5E1` | `#AEBED1` |
| Neutral 400 | `#94A3B8` | `#879AB2` |
| Neutral 500 | `#64748B` | `#637891` |
| Neutral 600 | `#475569` | `#4B5E75` |
| Neutral 700 | `#334155` | `#33445C` |
| Neutral 800 | `#1E293B` | `#1B2A3F` |
| Neutral 900 | `#0F172A` | `#0B1322` |

**Theme rule:** In light mode, use the darker end of the scale for text and the lighter end for surfaces. In dark mode, use the lighter end for text and the darker end for surfaces. Neutral 900 is the deepest light-theme text / dark-theme surface value; Neutral 50 is the light-theme surface / dark-theme text end of the scale.

### 2.3 Semantic colors

| Semantic role | Light theme | Dark theme | Expected use |
|---|---:|---:|---|
| Success | `#08704B` | `#65DBA5` | Accepted states, positive changes, successful operations |
| Warning | `#A44400` | `#FFAA69` | Attention-required states and warnings |
| Error | `#B11B41` | `#FF8299` | Destructive actions, failures, invalid states |
| Info | `#6240B2` | `#C6B3FF` | Informational statuses and neutral notices |

Semantic colors must be accompanied by an understandable label, icon, or other textual cue. The reference's success badge, for example, combines a check icon with the word `Accepted`.

### 2.4 Theme surface tokens

Use semantic variables in components rather than scattering raw hex values through the application.

| Token | Light theme | Dark theme |
|---|---:|---:|
| `surface` | `#FFFFFF` | `#0B1322` |
| `raised` | `#F8FAFC` | `#121E30` |
| `ink` | `#0F172A` | `#F1F5F9` |
| `muted` | `#475569` | `#AEBED1` |
| `edge` | `#E2E8F0` | `#33445C` |
| `control-edge` | `#64748B` | `#879AB2` |
| `brand` | `#004EEB` | `#579EFF` |
| `on-brand` | `#FFFFFF` | `#0B1322` |
| `brand-hover` | `#003DBA` | `#80B8FF` |
| `soft` | `#EDF4FF` | `#172B48` |
| `secondary` | `#855600` | `#FFC247` |
| `success` | `#08704B` | `#65DBA5` |
| `success-bg` | `#E5F8F0` | `#12352A` |
| `warning` | `#A44400` | `#FFAA69` |
| `neutral-500` | `#64748B` | `#637891` |
| `danger` | `#B11B41` | `#FF8299` |
| `danger-hover` | `#8E1535` | `#FFA3B4` |
| `on-danger` | `#FFFFFF` | `#0B1322` |
| `focus` | `#004EEB` | `#579EFF` |

Suggested CSS custom-property structure, following the supplied reference:

```css
.theme-root {
  --surface: #fff;
  --raised: #f8fafc;
  --ink: #0f172a;
  --muted: #475569;
  --edge: #e2e8f0;
  --control-edge: #64748b;
  --brand: #004eeb;
  --on-brand: #fff;
  --brand-hover: #003dba;
  --soft: #edf4ff;
  --secondary: #855600;
  --success: #08704b;
  --success-bg: #e5f8f0;
  --info: #6240b2;
  --warning: #a44400;
  --neutral-500: #64748b;
  --danger: #b11b41;
  --danger-hover: #8e1535;
  --on-danger: #fff;
  --focus: #004eeb;
}

.theme-root[data-theme="dark"] {
  color-scheme: dark;
  --surface: #0b1322;
  --raised: #121e30;
  --ink: #f1f5f9;
  --muted: #aebed1;
  --edge: #33445c;
  --control-edge: #879ab2;
  --brand: #579eff;
  --on-brand: #0b1322;
  --brand-hover: #80b8ff;
  --soft: #172b48;
  --secondary: #ffc247;
  --success: #65dba5;
  --success-bg: #12352a;
  --info: #c6b3ff;
  --warning: #ffaa69;
  --neutral-500: #637891;
  --danger: #ff8299;
  --danger-hover: #ffa3b4;
  --on-danger: #0b1322;
  --focus: #579eff;
}
```

The `info` color is part of the semantic palette and is defined as `--info` in both CSS blocks above (`#6240b2` in light theme, `#c6b3ff` in dark theme). Use it for informational UI.

### 2.5 Chart palette

Use the chart palette for data series, not as a general-purpose UI accent palette.

| Series | Light theme | Dark theme | Marker | Line pattern |
|---|---:|---:|---|---|
| Blue | `#0064A0` | `#56B4E9` | Circle `●` | Solid |
| Gold | `#8A5A00` | `#F0CB56` | Square `■` | `9 4` |
| Teal | `#00765C` | `#44C7A3` | Diamond `◆` | `2 4` |
| Magenta | `#9A3F79` | `#E69BC9` | Triangle `▲` | `12 4 2 4` |
| Vermilion | `#B33F16` | `#F78260` | Cross `✚` | `4 4` |
| Slate | `#475569` | `#AEBED1` | Ring `○` | `15 5` |

Every chart series must be identifiable through more than color. Pair its color with the corresponding marker and line pattern. Keep a visible legend and make it possible to distinguish enabled and hidden series. The reference demonstrates legend controls that toggle individual series.

---

## 3. Layout, spacing, shape, and elevation

### 3.1 Spacing scale

Use the following spacing values as the base scale. Values are pixels.

`4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`

Use the scale consistently for gaps, padding, and section rhythm. The reference uses compact spacing inside controls and more generous spacing between major content sections.

### 3.2 Border radius

| Token | Radius | Typical use |
|---|---:|---|
| `radius-sm` | `4px` | Small tags and compact details |
| `radius-md` | `8px` | Buttons, fields, and small cards |
| `radius-lg` | `12px` | Main theme panels and larger containers |
| `radius-xl` | `16px` | Larger surfaces when additional softness is needed |
| `radius-pill` | `999px` | Status badges and fully rounded progress tracks |

The reference specifically uses `12px` for theme panels, `8px` for controls, cards, toasts, and dialogs, and pill radius for status badges.

### 3.3 Elevation

| Level | Shadow | Usage |
|---|---|---|
| 0 | `none` | Flat surfaces and ordinary layout regions |
| 1 | `0 1px 2px #0F172A1F` (light) / `0 1px 2px #0006` (dark) | Subtle separation, such as a toast |
| 2 | `0 4px 12px #0F172A24` (light) / `0 4px 12px #0008` (dark) | Raised floating surfaces |
| 3 | `0 12px 32px #0F172A2B` (light) / `0 12px 32px #000A` (dark) | Modal / high-priority overlay |

Prefer borders and surface contrast for ordinary page structure. Reserve stronger elevation for surfaces that genuinely sit above the page, such as dialogs.

### 3.4 Main content width and page shell

The supplied reference uses a centered shell with a maximum width of `1280px`:

```css
.shell {
  width: min(1280px, calc(100% - 112px));
  margin-inline: auto;
}
```

The shell narrows at the supplied breakpoints; see [Responsive behavior](#9-responsive-behavior). Keep page content aligned to a shared shell rather than creating unrelated horizontal margins for each section.

### 3.5 Surface hierarchy

Use the following hierarchy:

- **Page background:** the base neutral surface.
- **Primary surface:** `surface`, usually white in light mode and deep navy in dark mode.
- **Raised surface:** `raised`, for card interiors, secondary content blocks, and control backgrounds where appropriate.
- **Borders:** `edge` for panel and section separation; `control-edge` for interactive fields and controls.
- **Soft interaction surface:** `soft` for hover and selected backgrounds.

Do not add shadows to every card. Most structural separation in the reference comes from background contrast and thin borders.

---

## 4. Typography

### 4.1 Font families

The system uses three Google Fonts:

| Role | Font | Use |
|---|---|---|
| Headings | **Manrope** | Page titles, section headings, card metrics, and high-emphasis labels |
| Body | **Inter** | Paragraphs, form labels, descriptions, tables, and general interface text |
| Code / technical metadata | **JetBrains Mono** | Problem IDs, code-like values, section indexes, eyebrow labels, and technical metadata |

The supplied font import includes Manrope weights `500, 600, 700, 800`; Inter weights `400, 500, 600, 700`; and JetBrains Mono weights `400, 500, 600`.

### 4.2 Type scale

| Style | Font | Size | Weight | Line height |
|---|---|---:|---:|---:|
| Display | Manrope | `64px` | `700` | `1.00` |
| H1 | Manrope | `48px` | `700` | `1.12` |
| H2 | Manrope | `36px` | `700` | `1.18` |
| H3 | Manrope | `28px` | `700` | `1.25` |
| H4 | Manrope | `20px` | `700` | `1.35` |
| Body | Inter | `16px` | `400` | `1.55` |
| Small | Inter | `14px` | `500` | `1.50` |
| Caption | Inter | `14px` | `600` | `1.45` |

The reference also uses responsive display sizing for the style-guide hero (`clamp(57px, 7.5vw, 106px)`) and responsive section headings (`clamp(34px, 4vw, 46px)`). These are layout-specific examples, not replacements for the base type scale.

### 4.3 Typographic rules

- Use Manrope for headings; do not use it for long body paragraphs.
- Use Inter for the default body and interface copy.
- Use JetBrains Mono for IDs and technical snippets, not for ordinary prose.
- Use uppercase, letter-spaced mono text for compact eyebrows and section identifiers, as shown in the reference.
- Keep muted text visibly secondary but readable against its surface.
- Use numeric emphasis sparingly. The reference's statistic value is `34px`, Manrope, weight `800`, with `1.2` line height.
- Apply antialiased font rendering, as in the supplied stylesheet.

---

## 5. Interaction and component states

Every interactive component must account for these states:

| State | Required behavior |
|---|---|
| Default | Normal appearance and available action |
| Hover | Clear visual feedback, usually using `brand-hover` or `soft` |
| Focus | Clearly visible keyboard focus indicator |
| Disabled | Action unavailable; use muted text, raised background, and edge border; show `not-allowed` cursor |

The source demonstrates a state preview for these four states. Components should not rely on hover alone to communicate interactivity.

### 5.1 Focus treatment

The global reference rule is:

```css
:focus-visible {
  outline: 2px solid var(--focus, #004eeb);
  outline-offset: 2px;
}
```

The component specimen also demonstrates a `2px` outline with a `2px` offset. Keep the focus ring visible in the light theme (fully verified) and in the dark theme when dark mode ships (P1), and avoid removing the browser outline without an equivalent replacement.

### 5.2 Pointer and target size

- The supplied common controls have a minimum height and width of `44px`.
- Use a pointer cursor for enabled buttons and clickable controls.
- Use `not-allowed` for disabled controls.
- Icon-only buttons must retain a minimum `44px × 44px` target, even when the icon itself is smaller.

### 5.3 Disabled controls

Disabled buttons, tags, tabs, icon buttons, fields, statistic cards, and table actions use the theme's muted / raised / edge tokens. A disabled control must not look like an active primary action.

---

## 6. Component specifications

### 6.1 Buttons

The reference defines four variants.

| Variant | Appearance | Use |
|---|---|---|
| Primary | Brand background, on-brand text, brand border | Main action within a screen or section |
| Secondary | Surface background, control border, ink text | Supporting action |
| Ghost | Transparent background and border, brand text | Low-emphasis action or text-like control |
| Danger | Danger background, on-danger text, danger border | Destructive action requiring explicit intent |

**Base metrics:** minimum `44px` height and width, `6px 11px` padding, `8px` radius, `14px` text, weight `600`, with a `6px` icon/text gap when an icon is present.

**Hover behavior:**

- Primary uses `brand-hover` for both background and border.
- Danger uses `danger-hover` for both background and border.
- Secondary and ghost use the `soft` background.

Disabled buttons use the disabled treatment described above. Do not use danger styling for ordinary navigation or non-destructive actions.

### 6.2 Text inputs and select fields

**Base metrics:** minimum `44px` height, `6px 9px` padding, `8px` radius, and a `1px` control border.

- Place a visible label above each field.
- Labels use Inter, `14px`, weight `600`, and a `5px` label-to-field gap.
- Use `control-edge` for the default border.
- On hover, change the border to `brand`.
- Use `surface` for the field background and `ink` for its value.
- Use `muted`, `raised`, and `edge` for disabled fields.
- Keep field groups in two columns when space permits; stack them on narrow screens.

The reference specimen includes a text input for a problem ID and a select for difficulty (`Easy`, `Medium`, `Hard`). These are examples of field types, not a requirement that every form use those exact values.

### 6.3 Badges and tags

**Status badge:** inline-flex layout, `4px 8px` padding, pill radius, `12px` text, weight `700`, semantic foreground and background. Use a status icon where it improves recognition. Example: a check icon and `Accepted` label.

**Removable tag:** common control treatment with a visible label and close icon. The close action must be a real button/action and have an accessible name that describes which tag is removed. The supplied specimen uses a removable `Graphs` tag.

Keep status badges visually distinct from interactive tags. A static status badge should not look clickable.

### 6.4 Tabs

The reference uses a horizontal tab row with a bottom border.

- Use a `2px` brand-colored underline for the active tab.
- Active text uses the brand color.
- Inactive tabs remain neutral.
- Hover uses the `soft` background.
- Each tab has a minimum `44px` target height.
- Expose the selected state programmatically, such as with `aria-selected` for a tab interface or `aria-pressed` for the reference's button-group specimen.

Tabs switch the displayed content, not merely their own visual state. The example has `Overview` and `Submissions` tabs.

### 6.5 Cards and statistic cards

A standard compact card uses:

- `raised` background;
- `edge` border;
- approximately `8px` radius;
- `13px` internal padding;
- `14px` supporting text.

A statistic card emphasizes one metric. The reference uses a `34px / 1.2` Manrope, weight `800` value, with a label and supporting status/change text. The sample also makes the statistic card expandable, exposing additional detail. If a card is interactive, make its action and expanded state apparent and programmatically exposed (`aria-expanded`).

### 6.6 Tables

The reference's table pattern is intentionally simple and information-dense.

- Use full available width and collapsed borders.
- Left-align text.
- Use `14px` table text.
- Use `6px` cell padding.
- Separate rows with a `1px` `edge` border.
- Apply `soft` to the row on hover.
- Use semantic table markup with header cells and appropriate scopes.
- If a cell contains an action, make that action a real control and expose its selected state.
- Use JetBrains Mono for technical identifiers such as problem IDs.

The specimen columns are `Problem`, `Difficulty`, and `Status`; they illustrate a pattern rather than a mandatory schema for every data table.

### 6.7 Progress bars

The supplied progress pattern is a read-only progress indicator.

- Put a visible label above the bar.
- Show the percentage/value as text as well as a visual fill.
- Use a `10px` height and pill-shaped track.
- Use `edge` for the track and `brand` for the fill.
- Use a semantic `<progress>` element with a correct `value` and `max`.

The specimen shows a weekly goal at `72%`. Treat that value as sample data only.

### 6.8 Empty states

The reference empty state is centered and compact:

- A relevant icon at the top.
- A direct title explaining what is absent.
- A short description explaining why the area is empty or what will appear there.
- One secondary action when a useful next step exists.
- `raised` background, `edge` border, and compact card styling.

Do not show an action that cannot resolve or meaningfully advance the empty state. Once content exists, replace the empty-state presentation with the relevant content view.

### 6.9 Toast notifications

The toast specimen uses a three-column layout: status icon, message content, and dismiss action.

- Use `9px` padding, `8px` radius, `edge` border, and level-1 elevation.
- Use a semantic icon and a concise title.
- Supporting copy uses `14px` muted text.
- Provide a dismiss control with an accessible name.
- Announce dynamic status feedback through an appropriate live region (`role="status"` in the reference).

The example message is `Practice list updated` with a short supporting sentence. Keep actual notification copy specific to the operation that completed.

### 6.10 Modal dialogs

The reference uses a native HTML `<dialog>` opened with `showModal()`.

- Width: `min(400px, calc(100% - 40px))`.
- Padding: `22px`.
- Radius: `8px`.
- Surface: `raised`.
- Elevation: level 3.
- Backdrop: dark translucent overlay (`#0F172AA6` in the supplied CSS).
- Include a clear title, a concise explanation, and explicit actions.
- Use a secondary action for cancellation and a danger action for destructive confirmation.

The reference's example is a remove-confirmation dialog. Its demo confirmation does not change real data; product dialogs must connect their actions to the actual operation and handle failure states.

### 6.11 Charts

The chart specimen is a multi-series line chart with six rounds, grid lines, axis labels, point markers, and a toggleable legend.

Required chart conventions from the reference:

- Use the six defined chart colors in their named order.
- Pair each series with its dedicated marker and dash pattern.
- Use muted axis text and neutral grid lines.
- Provide a descriptive accessible chart name / summary.
- Provide a visible legend.
- Allow users to toggle series when comparison requires it; expose each legend item's selected/visible state.
- Do not communicate a series solely through color.

The sample data is illustrative. Do not reuse its plotted values as project metrics.

### 6.12 Icons

The reference uses simple line icons with a consistent visual treatment: no fill, rounded line caps and joins, and approximately `1.65px` stroke width. Icons support a label or action; they should not replace essential text. Use consistent icon sizing and alignment within controls. `lucide-react` is the icon library, installed with an exact pinned version (no caret range), with `strokeWidth` 1.65 on all icons.

---

## 7. Data and feedback patterns

The supplied system explicitly demonstrates these reusable patterns:

| Pattern | Purpose | Interaction / semantics |
|---|---|---|
| Statistic card | Highlight a key metric | Can expand to reveal supporting detail; expose expanded state |
| Table row | Present structured records | Hover feedback; row actions expose selected state |
| Progress bar | Show completion against a goal | Read-only in the specimen; show text value and semantic progress value |
| Empty state | Explain why a content area has no records | Provide a relevant next action when available |
| Chart card | Compare multiple data series | Legend controls toggle series; markers and line patterns reinforce color |
| Toast | Confirm a completed operation | Status announcement and dismiss action |
| Modal | Request confirmation or focused input | Explicit cancel and confirm actions |

Use these patterns consistently rather than creating a visually unrelated component for each screen.

---

## 8. Accessibility requirements

The source identifies WCAG AA as a target and includes several accessibility practices in the implementation. Treat accessibility as a product requirement, not as a visual finishing step.

### Requirements directly represented in the reference

- A visible `:focus-visible` outline with a `2px` stroke and `2px` offset.
- A minimum `44px` target size for common controls.
- Semantic color paired with text or icons.
- A status toast using `role="status"` / live announcement behavior.
- A descriptive accessible name for the chart.
- Accessible labels for fields.
- Table header semantics (`th`, `scope="col"`).
- Programmatic states for toggles and expandable components (`aria-pressed`, `aria-expanded`).
- A dismiss button with an accessible name.
- Native progress semantics with a label and correct numeric values.

### Implementation checks

- Verify text and control contrast in the light theme, which must be fully verified; dark theme verification is required only when dark mode ships (P1). The presence of a WCAG AA label in the reference is a target, not proof that every color pairing has been formally measured.
- Ensure every input has a persistent label; placeholders are not substitutes for labels.
- Ensure keyboard users can reach and operate all interactive controls.
- Ensure the focus ring is not clipped by parent containers.
- Keep status meaning understandable without color.
- Give icon-only controls an accessible name.
- Ensure modal dialogs have a meaningful title and that the close/cancel path is usable.
- Ensure chart summaries and legends provide a text alternative to visual series alone.

---

## 9. Responsive behavior

Use the breakpoints and shell behavior present in the supplied stylesheet.

| Viewport | Shell width | Other behavior |
|---|---|---|
| Above `900px` | `min(1280px, calc(100% - 112px))` | Full desktop layout |
| `≤900px` | `calc(100% - 56px)` | Content keeps a narrower outer margin |
| `≤767px` | `calc(100% - 36px)` | Hero becomes one column; blueprint aligns left and caps at `330px`; navigation wraps; nav links use at least `46px` height |
| `≤380px` | `calc(100% - 28px)` | Header label reduces to `12px`; panel horizontal padding becomes `12px`; two-column field grid becomes one column |

Additional responsive rules from the reference:

- Desktop hero: two-column grid, proportions `1.2fr / 0.8fr`, with a minimum height of `322px` and `35px` gap.
- Mobile hero: one column, `12px` gap, and `28px` block padding.
- Blueprint illustration: maximum width `420px` on larger layouts and `330px` at the mobile breakpoint.
- Navigation: flexible wrapping; desktop links have a `57px` minimum height and mobile links a `46px` minimum height.
- Keep panel content from overflowing horizontally. Allow button groups, tags, and chart legends to wrap.

When adding new screens, preserve the same hierarchy: stack primary content before secondary content, keep controls usable, and avoid horizontal scrolling for ordinary page content.

---

## 10. Application structure and implementation guidance

The reference is implemented in React and uses Tailwind CSS plus component-level CSS. It demonstrates reusable React pieces for icon rendering, section headings, theme comparison panels, swatches, buttons, state previews, component specimens, and data patterns.

For the project implementation:

1. Keep design tokens centralized as CSS custom properties or a single theme configuration.
2. Build shared components for buttons, fields, badges, tags, tabs, cards, tables, progress, empty states, toasts, and dialogs.
3. Make theme selection change semantic tokens; avoid maintaining separate, unrelated light and dark component implementations. (Light theme is the shipped default; dark mode is P1.)
4. Model interactive states explicitly in React state. The reference uses React state for tabs, tags, toast visibility, selected rows, chart-series visibility, and expandable statistics.
5. Use semantic HTML elements whenever they fit the component's meaning.
6. Keep content data separate from visual components. Example chart and statistic values in the guide are demonstration data, not project defaults.
7. Avoid one-off CSS values when an existing spacing, radius, color, or elevation token is suitable.
8. Keep focus, disabled, hover, and selected behavior in the shared component itself so screens do not implement these inconsistently.

### Token naming

Colors use the canonical names in section 2.4 (`--brand`, `--surface`, `--raised`, `--ink`, `--muted`, `--edge`, and so on).

```css
:root {
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --space-16: 64px;

  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-pill: 999px;
}
```

---

## 11. Do and don't

### Do

- Use the primary blue consistently for the main action and selected states.
- Use neutral surfaces, borders, and spacing to organize dense content.
- Use Manrope / Inter / JetBrains Mono according to their defined roles.
- Keep control dimensions and radii consistent.
- Show visible hover, focus, and disabled states.
- Pair semantic colors with text or icons.
- Use marker shapes and line patterns in charts in addition to color.
- Make empty states explain what is missing and what can happen next.
- Keep dark mode designed through its own semantic values (dark mode is P1; light theme must be fully verified).

### Don't

- Introduce extra brand colors for individual screens without extending the design system deliberately.
- Use the warning/secondary accent as the default primary action color.
- Use color as the only indication of status or chart-series identity.
- Remove focus outlines without a replacement.
- Make ordinary controls smaller than the reference's `44px` minimum target.
- Put shadows on every container; use borders and surface hierarchy first.
- Render static status badges as though they are interactive controls.
- Reuse illustrative chart values or example labels as actual product data.
- Invent product flows or screen requirements that are not covered by the approved product specification.

---

## 12. Design QA checklist

Use this checklist when reviewing a new screen or component.

### Visual consistency

- [ ] Uses the correct light theme semantic tokens (light theme is fully verified; dark theme only when dark mode ships, P1).
- [ ] Uses only the defined brand, neutral, semantic, and chart palettes unless an extension is documented.
- [ ] Uses Manrope, Inter, and JetBrains Mono according to their intended roles.
- [ ] Uses the shared spacing, radius, and elevation scales.
- [ ] Aligns content to the common page shell.
- [ ] Has a clear heading, content, and action hierarchy.

### Components and behavior

- [ ] Buttons use the correct variant and have a real action.
- [ ] Inputs have visible labels and the correct hover / focus / disabled states.
- [ ] Tabs expose the active state and switch the displayed content.
- [ ] Badges and tags are visually and behaviorally distinct.
- [ ] Destructive actions use the danger variant and require explicit intent.
- [ ] Empty states provide a meaningful next step where one exists.
- [ ] Toasts announce the result and can be dismissed.
- [ ] Dialogs provide clear cancel and confirm actions.
- [ ] Tables and charts remain readable with real content.

### Accessibility

- [ ] All controls are keyboard accessible.
- [ ] Focus-visible indicators are clear in the light theme (fully verified; dark theme only when dark mode ships, P1).
- [ ] Controls meet the reference's `44px` target-size baseline.
- [ ] Semantic colors are paired with text or icons.
- [ ] Inputs, tables, progress, dialogs, and chart controls have appropriate semantics and accessible names.
- [ ] Text and interaction contrast has been checked in the light theme (fully verified; dark theme only when dark mode ships, P1).

### Responsive QA

- [ ] Layout is checked above `900px`, at `900px`, at `767px`, and at `380px` or below.
- [ ] Content stacks without losing its hierarchy.
- [ ] Navigation and inline groups wrap cleanly.
- [ ] Forms become single-column on very narrow screens.
- [ ] No unintended horizontal overflow is introduced.

---

## 13. Scope boundaries and items not specified by the reference

The supplied TSX and CSS define a style-guide page and reusable component specimens. They do **not** fully specify:

- The complete product sitemap or page-by-page information architecture.
- Authentication, onboarding, account settings, or role-permission flows.
- The exact student and coach dashboards.
- Problem, contest, submission, team, course, or coaching workflows.
- Loading, network-error, server-error, and form-validation patterns beyond the demonstrated disabled and feedback components.
- Exact mobile navigation behavior beyond wrapping the sample navigation.
- Motion, transition durations, animation rules, or reduced-motion behavior.
- A complete icon library or naming convention. (Project specification: `lucide-react`, pinned exactly, `strokeWidth` 1.65 — see section 6.12.)
- A formal contrast audit proving WCAG AA compliance for every token combination.

These areas should be specified from the product requirements before implementation. When extending the system, preserve the tokens, typography, surfaces, spacing, component states, and accessibility conventions documented here rather than inventing a separate visual language.

---

## 14. Reference implementation notes

The original style guide contained:

- A React style-guide page branded `Trio` and labeled `DESIGN SYSTEM / V1.0`.
- Four guide sections: Foundations, Typography, Components, and Data patterns.
- A light/dark theme comparison for tokens and components.
- A state preview for Default, Hover, Focus, and Disabled.
- Sample problem-related UI such as a problem ID, difficulty, accepted badge, and problem table row.
- Demonstration data for a statistic card, weekly progress, empty state, and six-series practice-activity line chart.
