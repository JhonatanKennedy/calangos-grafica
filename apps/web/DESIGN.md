---
name: Calangos Gráfica — Catálogo-prova
description: A print-shop catalog rendered as a numbered proof sheet on offset paper.
colors:
  offset-paper: "#F6F1E7"
  paper-raised: "#FFFDF8"
  proof-ink: "#17131A"
  barita-black: "#131116"
  negative-raised: "#1D1A21"
  negative-ink: "#F4EEE3"
  process-magenta: "#E5177B"
  magenta-text: "#B80E5E"
  process-cyan: "#17B0A7"
  cyan-text: "#0F716C"
  proof-yellow: "#FFD23F"
  proof-rule: "color-mix(in srgb, #17131A 18%, transparent)"
  proof-rule-strong: "color-mix(in srgb, #17131A 45%, transparent)"
  proof-muted: "color-mix(in srgb, #17131A 68%, transparent)"
  negative-rule: "color-mix(in srgb, #F4EEE3 16%, transparent)"
  negative-rule-strong: "color-mix(in srgb, #F4EEE3 42%, transparent)"
  negative-muted: "color-mix(in srgb, #F4EEE3 64%, transparent)"
  magenta-text-negative: "#FF6FAE"
  cyan-text-negative: "#67DED5"
typography:
  display:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.3rem, 8.6vw, 5.6rem)"
    fontWeight: 800
    lineHeight: 0.82
    letterSpacing: "-0.04em"
  plate-number:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(3rem, 6.8vw, 6rem)"
    fontWeight: 800
    lineHeight: 0.78
    letterSpacing: "-0.04em"
  plate-name:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.55rem, 3vw, 2.7rem)"
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "-0.035em"
  price:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.35rem, 2.2vw, 1.85rem)"
    fontWeight: 700
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
  spec:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    fontFeature: "tabular-nums"
  annotation:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 400
    letterSpacing: "0.18em"
  nav-label:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 400
    letterSpacing: "0.16em"
  spec-label:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 400
    letterSpacing: "0.16em"
  stamp:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 700
    letterSpacing: "0.14em"
  action:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 600
    letterSpacing: "0.18em"
  index-heading:
    fontFamily: "Bricolage Grotesque, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.05rem, 1.8vw, 1.35rem)"
    fontWeight: 600
    letterSpacing: "-0.01em"
rounded:
  none: "0"
spacing:
  gutter: "clamp(1rem, 4vw, 3.25rem)"
  plate-pad: "clamp(0.9rem, 2vw, 1.5rem)"
  grid-gap: "clamp(1rem, 3vw, 2.5rem)"
  plate-gap: "clamp(2rem, 5vw, 4.5rem)"
  section-pad: "clamp(1.5rem, 4vw, 3rem)"
  masthead-pad: "clamp(1.1rem, 3.5vw, 2.6rem) 0 clamp(1rem, 3vw, 2rem)"
components:
  plate:
    backgroundColor: "{colors.offset-paper}"
    textColor: "{colors.proof-ink}"
    rounded: "{rounded.none}"
    padding: "{spacing.plate-pad} 0 0"
  plate-name:
    typography: "{typography.plate-name}"
    textColor: "{colors.proof-ink}"
  plate-price:
    typography: "{typography.price}"
    textColor: "{colors.proof-ink}"
  spec-label:
    typography: "{typography.spec-label}"
    textColor: "{colors.proof-muted}"
  stock-stamp-in:
    textColor: "{colors.cyan-text}"
    typography: "{typography.stamp}"
    rounded: "{rounded.none}"
    padding: "0.24rem 0.5rem 0.2rem"
  stock-stamp-low:
    backgroundColor: "{colors.proof-yellow}"
    textColor: "{colors.proof-ink}"
    typography: "{typography.stamp}"
    rounded: "{rounded.none}"
    padding: "0.32rem 0.55rem 0.28rem"
  stock-stamp-out:
    backgroundColor: "{colors.proof-ink}"
    textColor: "{colors.offset-paper}"
    typography: "{typography.stamp}"
    rounded: "{rounded.none}"
    padding: "0.32rem 0.55rem 0.28rem"
  action-link:
    textColor: "{colors.magenta-text}"
    typography: "{typography.action}"
  masthead-wordmark:
    typography: "{typography.display}"
    textColor: "{colors.proof-ink}"
  masthead-wordmark-accent:
    typography: "{typography.display}"
    textColor: "{colors.magenta-text}"
  color-bar:
    backgroundColor: "{colors.proof-ink}"
    width: "100%"
    height: "12px"
  gecko-mark:
    backgroundColor: "{colors.proof-ink}"
    width: "100%"
---

# Design System: Calangos Gráfica — Catálogo-prova

## Overview

**Creative North Star: "The Proof Sheet"**

The public catalog is a print proof, not a storefront. Every product is a numbered plate in a specimen: an image field, a display name, and a ruled spec line that states category, price, and stock. The visitor is meant to feel that the shop understands print — that the page itself has been set, trimmed, and marked for registration — without ever seeing an e-commerce card grid.

The world is built from a fixed set of press materials. Offset paper is the ground, proof ink is the type, and magenta, cyan, and yellow are full-strength fields. Hairline rules, crop marks, registration targets, an eight-segment colour bar, and a fixed scroll trail are the apparatus. The gecko from the shop's logo is reduced to a single-ink mask and used as a structural registration unit, never as a sticker. Dark mode is the negative proof: the same inks on a barita-black ground, not a grey UI theme.

The system is flat, square, and typographic. There are no cards, no radius, and no shadows. Depth is carried by paper inside paper, ink fields, and rules. The one scroll-driven animation is the trail; the only other motion is hover feedback on a plate's photograph and action arrow.

**Key Characteristics:**
- Numbered plates (01–06) with a number rail, not product cards.
- Process inks used as whole fields — image area, stamp, colour bar — never as scattered accents.
- Proof apparatus: colour bar, crop marks, registration target, hairlines, specimen labels.
- Bricolage Grotesque for masthead, plate numbers, names, and prices; Archivo for body and tabular spec lines.
- Square corners, 1px hairlines, no shadow, no blur, no rounded surface.
- Light paper and barita-black negative share the same fixed inks.
- The gecko is a single-ink structural mark; the scroll trail is the only motion signature.

## Colors

A warm paper ground and near-black ink carry the page; three saturated process inks fill the plates.

### Primary
- **Proof Ink** (#17131A): Type, rules, the solid out-of-stock field, the gecko mask, and the dark caps of the colour bar. Also the fixed text colour on every saturated field; it does not change when the paper does.
- **Offset Paper** (#F6F1E7): The sheet ground for the whole public surface. The `CatalogShell` scopes it to `.catalog`; the admin never inherits it.
- **Raised Paper** (#FFFDF8): Only inside the plate's image frame, so an empty field reads as a mounted proof area rather than as page background.

### Secondary
- **Process Magenta** (#E5177B): Plate numbers, the "gráfica" wordmark accent, the image field for Cartões and Adesivos, and the start of the scroll trail.
- **Process Cyan** (#17B0A7): The image field for Banners, the double-ruled in-stock stamp, and the middle of the scroll trail.
- **Proof Yellow** (#FFD23F): The image field for Cartazes, the low-stock field, text selection, and the skip link. Also the end of the scroll trail.

### Tertiary
- **Deep Magenta Text** (#B80E5E): Small magenta type on paper — the wordmark accent, "abrir prancha", hover underlines, and focus rings. The full-strength magenta is a field colour and is not legible enough for small copy.
- **Deep Cyan Text** (#0F716C): The in-stock stamp label. The full-strength cyan remains the field colour.

### Neutral
- **Barita Black** (#131116): The dark-mode sheet ground — a negative proof, not a grey theme.
- **Negative Raised** (#1D1A21): The dark-mode image frame, one step off the barita ground.
- **Negative Ink** (#F4EEE3): Dark-mode type, rules, and the gecko mask.
- **Proof Rule** (#17131A at 18%): Standard hairlines — spec rows, the info column's left rule, the dashed scroll rail.
- **Proof Rule Strong** (#17131A at 45%): Structural rules — the masthead's bottom border, plate top rules, the image frame, crop marks, the logo label's border.
- **Proof Muted** (#17131A at 68%): Secondary copy, labels, and the category index line.
- **Negative variants:** rules and muted text use #F4EEE3 at 16% / 42% / 64%; small magenta and cyan text lighten to #FF6FAE and #67DED5.

**The Field, Not Accent Rule.** Process inks fill whole areas — a plate's image field, a stock stamp, a colour-bar segment, a selection. They are never used as small icons, tinted chips, decorative underlines, or text gradients. When an ink must carry small type on paper, use its `-text` variant instead.

**The Negative Proof Rule.** Dark mode swaps the paper for barita black and the ink for #F4EEE3, but saturated fields keep #17131A text in both themes. A field does not become lighter when the paper becomes black; `--proof-on-color` is fixed for exactly this reason.

**The Scoped Ink Rule.** The proof palette lives on `.catalog`, the class the public shell puts on its root. Admin surfaces keep the shadcn token set untouched. Future public routes get the world by mounting the shell; future admin work must never import it.

**The Contact Dock Exception.** The fixed contact dock is the one place outside the proof palette. Its WhatsApp button uses the channel's #25D366 field, and its Instagram button uses the official gradient (#FEDA77 → #F58529 → #DD2A7B → #8134AF → #515BD4), both with a white glyph and a 2px offset-paper border. Those values exist only in `ContactDock`; the proof tokens are unchanged, and no other public component may copy the brand colours. The exception is confined to this overlay because the two channels are third-party identities, not part of the shop's print vocabulary.

## Typography

**Display Font:** Bricolage Grotesque (with ui-sans-serif, system-ui, sans-serif)
**Body Font:** Archivo (with ui-sans-serif, system-ui, sans-serif)
**Label/Mono Font:** Archivo, with tabular figures where numbers are compared.

**Character:** Bricolage Grotesque gives the masthead, plate numbers, and product names a slightly eccentric editorial voice; Archivo keeps the spec lines quiet, upright, and aligned. The pairing is set, not styled: display type is tight and heavy, body type is plain and legible. `font-synthesis-weight: none` means a weight must exist in the loaded family; do not fake bold.

### Hierarchy
- **Display** (800, clamp(2.3rem, 8.6vw, 5.6rem), line-height 0.82, letter-spacing -0.04em): The "Calangos gráfica" masthead. Tracks at the floor, never tighter.
- **Plate number** (800, clamp(3rem, 6.8vw, 6rem), line-height 0.78, letter-spacing -0.04em): The 01–06 index in the rail. Magenta, tabular, zero-padded to two digits.
- **Plate name** (700, clamp(1.55rem, 3vw, 2.7rem), line-height 0.98, letter-spacing -0.035em): The product name inside a plate. On mobile it becomes clamp(1.75rem, 7.5vw, 2.4rem).
- **Price** (700, clamp(1.35rem, 2.2vw, 1.85rem), letter-spacing -0.02em): The `preço` value, set in the display face.
- **Index heading** (600, clamp(1.05rem, 1.8vw, 1.35rem), letter-spacing -0.01em): "Catálogo de produtos", the catalog page's `h1`.
- **Body** (400, 0.9375rem, line-height 1.55): Descriptions, capped at 44ch. The 404 body and the empty-state line use the same size.
- **Spec** (400, 0.9375rem, tabular figures): `categoria`, `preço`, and `estoque` values, aligned right against their labels.
- **Annotation label** (400, 0.625rem, letter-spacing 0.18em, uppercase via CSS): Rail labels ("prancha", "prova"), the masthead annotation, "prancha avulsa", and the colophon (0.16em there).
- **Nav / index label** (400, 0.6875rem, letter-spacing 0.14–0.18em, uppercase via CSS): The category index line (0.14em), the back link (0.16em), and the sheet total (0.18em).
- **Spec label** (400, 0.6875rem, letter-spacing 0.16em, uppercase via CSS): The `categoria`, `preço`, and `estoque` row labels.
- **Stamp label** (700, 0.625rem, letter-spacing 0.14em, uppercase via CSS): The three stock stamps.
- **Action label** (600, 0.625rem, letter-spacing 0.18em, uppercase via CSS): "abrir prancha".

**The Tabular Spec Rule.** Every number that can be compared down a column — plate numbers, prices, stock counts, category counts — uses tabular figures. Proportional digits are reserved for running text, and there is almost none.

**The Tracking Floor Rule.** Display tracking never goes below -0.04em. The wordmark and plate numbers sit exactly at the floor; names use -0.035em and prices -0.02em. Body and spec text stay at normal tracking.

## Layout

The sheet is a flex column on a 100dvh minimum: colour bar, masthead, growing content area, colophon. The content area is `flex: 1 0 auto`, so a short page — the empty catalog or the 404 — still puts the colophon at the foot of the sheet instead of leaving blank paper beneath it. The shell is capped at 100rem wide and inset by a gutter of clamp(1rem, 4vw, 3.25rem).

The catalog itself is a list, not a grid of tiles. Each plate is a three-column grid: `minmax(5rem, 0.17fr)` for the number rail, `minmax(0, 1.12fr)` for the image field, and `minmax(0, 1fr)` for the ruled info column, with a clamp(1rem, 3vw, 2.5rem) gap. Plates are separated by a clamp(2rem, 5vw, 4.5rem) vertical gap and a 1px strong rule at the top of each plate, with clamp(0.9rem, 2vw, 1.5rem) of padding above the plate body.

The masthead uses the same shell width: an annotation line ("prova de catálogo" with a registration target and a flexible hairline), then a brand row aligned to the baseline of the wordmark and the white logo label. The wordmark takes clamp(2.3rem, 8.6vw, 5.6rem); the label is a square clamp(4.5rem, 9vw, 7.5rem), rotated 1.6deg, and holds its width so the wordmark wraps rather than crushing it. Below roughly 420px the wordmark stacks "Calangos" over "gráfica". That wrap is intentional and reviewed: the logo label and display scale both hold.

The catalog index line sits above the plates and repeats categories in first-appearance order with an ×count, plus a zero-padded total ("06 pranchas"). Category is never a second sort of the same data.

At 780px the plate collapses to one column: the rail becomes a horizontal row (label and number left, gecko right), the image field follows at full width, and the info column loses its left rule and padding. The plate gap and page gutters keep their clamps; there is no intermediate two-column state.

The colophon carries a 5px colour bar and a 10px label row: "Calangos Gráfica · catálogo de produtos" on the left, and on the right an imprint column with "marcas de registro" above "desenvolvido por Jhonatan Kennedy". The credit is set in the same annotation style as the rest of the colophon — it is part of the sheet's imprint, not a badge or a second brand. Crop marks sit at the top corners under the colour bar and at the sheet's foot, inset by the same gutter. The colophon reserves 6rem of bottom padding so the fixed contact dock never covers its label row when the sheet is scrolled to its foot.

## Elevation & Depth

There are no shadows anywhere in the system. There is no blur, no glass, no floating surface. Depth is a print fact: a raised paper tone (#FFFDF8) inside the image frame, a solid ink field, a hairline separating one plate from the next, and the sheet's own rhythm. A plate does not lift on hover; its photograph scales inside its frame and its action arrow nudges sideways.

**The Flat Sheet Rule.** Never introduce a box-shadow, drop-shadow, backdrop blur, or elevated card. If a region needs to separate from the paper, use a 1px rule, a raised-paper frame, or a full-strength ink field — in that order.

**The Paper-Inside-Paper Rule.** Raised paper is legitimate only inside the plate's image frame. It is not a card background and must not be used behind text, navigation, or the masthead.

## Shapes

The form language is the trim: square corners (0 radius), 1px hairlines, 1.5px stamp borders, and 0.75rem crop marks. Circles appear as the registration target — two concentric rings (radius 30 and 16 in a 100-unit viewBox) around a 2.5-unit dot, with a cross whose arms run past the outer ring — and as the contact dock's 48px channel buttons. The target inherits `currentColor`, so it prints in whatever ink surrounds it.

The gecko mark is a single-ink mask with a fixed 984:234 aspect ratio, painted in the current ink. The colour bar is a 12px strip of eight uneven flex segments in the ratios 2.4 / 1.1 / 1.5 / 0.8 / 3.1 / 0.9 / 1.7 / 0.5, always grounded on proof ink; the footer version is 5px tall. Image fields are 3:2 and clip their photograph.

Rotations are reserved for print artefacts: the logo label 1.6deg, the in-stock stamp -1deg, the low-stock stamp 1.2deg, and the out-of-stock stamp -2deg. Nothing else rotates.

**The Cut-Square Rule.** No border-radius, anywhere — except the contact dock's circular channel buttons, which are circles by the channels' own identity. Corners are trim marks, not rounded surfaces. A future surface that wants a radius is a different world.

**The Registered Mark Rule.** The registration target and the gecko are marks, not illustrations: monochrome, `currentColor` or the key ink, and always decorative (`aria-hidden`). Never recolour the gecko per category, animate it, or place it as a standalone hero image.

## Components

### Masthead
A full-width colour bar, then an annotation line (registration target, hairline, "prova de catálogo"), then the brand row. The wordmark is "Calangos" in proof ink at 800 with "gráfica" as a lighter accent (600) in deep magenta text; it is a link home. The white logo label is the only raster identity element: a square white card, 1px strong border, 1.6deg rotation, containing the unchanged logo JPEG. The label is `aria-hidden`; the adjacent brand link supplies the accessible name, so a screen reader does not hear the shop's name twice.

### Colour Bar
Eight full-bleed segments of magenta, cyan, yellow, and ink at 12px tall; the footer bar is 5px. Segment widths are deliberately uneven so the strip reads as a measured control bar, not a progress indicator. Decorative and `aria-hidden`.

### Plate
The signature component. A top hairline and padding introduce the plate; inside, the three-column grid places:
- **Number rail** (0.17fr): "prancha" label above a two-digit magenta number; on the single-product page the label is "prova" and no number is invented, because the plate number is a position in the catalog, not a stable product identity. The gecko sits at the foot of the rail, pushed down with `margin-top: auto`.
- **Image field** (1.12fr): 3:2, 1px strong rule, raised paper ground. With a photo, the image is `object-fit: cover` and scales to 1.03 on hover (700ms). Without a photo, the field is filled with the category's process ink and carries a registration target at clamp(4rem, 30%, 9rem); the empty state is designed, not a grey placeholder, and is `aria-hidden` because the product name follows in reading order.
- **Info column** (1fr): a 1px regular rule on the left and clamp(1rem, 2vw, 1.5rem) of padding. The stock stamp holds the top-right; the name and description follow; the ruled spec line is pushed to the foot so prices align across plates of unequal text.

The plate is never itself a link; the catalog wraps it in a link with an accessible label ("Abrir prancha de …"). On mobile the rail goes horizontal, the info column loses its rule, and the gecko sits at the right of the rail.

### Stock Stamp
Stock is a rubber stamp, not a pill. Three states, each with a fixed label, field, border, and rotation:
- **Em estoque:** transparent ground, 3px double border in deep cyan text, -1deg.
- **Últimas unidades:** solid proof-yellow field, 1.5px proof-ink border, proof-ink text, 1.2deg.
- **Esgotado:** solid proof-ink block, proof-ink border, offset-paper text, -2deg. The loudest mark on the sheet says "no"; the low-stock yellow is the nudge; in-stock recedes.

Labels are pt-BR and uppercased by CSS. The stamp is the only place the system uses a double border; it reads as a hand-applied artefact.

### Spec Line
A definition list of three ruled rows: `categoria`, `preço`, `estoque`. Each row is a flex baseline pair with a 1px regular top rule and 0.55rem vertical padding; the last row adds a bottom rule. Labels are 0.6875rem uppercase muted; values are 0.9375rem with tabular figures. The price is the exception: it is set in the display face at the price scale. This line — not an eyebrow above the name — is where category lives.

### Action and Back Links
Text controls, never buttons — except the buy panel's filled purchase field. "abrir prancha" is a 0.625rem, 600-weight, 0.18em deep-magenta label with a 0.5rem drawn chevron (two 1.5px borders rotated 45deg). Hover moves only the label-and-arrow span 5px to the right over 250ms; the arrow keeps its rotation. "Voltar ao catálogo" is the same drawn chevron pointing left at 0.6875rem/0.16em, with a transparent bottom border that turns full magenta on hover. Unicode arrows are deliberately not used: the two faces disagree on their weight, and at this size the glyph reads as a dash.

### Buy Panel
A ruled strip directly below the single-product plate, not a card. On the left, `quantidade` in the annotation-label style with a square bordered stepper (− value +) and a muted `un.` suffix; on the right, "Comprar" as a solid process-magenta field with proof-ink text and the drawn chevron, the one place a field acts as a button. Out of stock, the stepper disappears and the field reads "Perguntar disponibilidade". The panel is the public surface's only client component: the quantity is local draft state, never persisted, and changing it recomposes the link's `href` in place. The action is an anchor, not a script — activation is one navigation to WhatsApp. At phone width the quantity row spans the strip and the action becomes full width.

### Empty State and 404
A bordered box (1px strong rule) on the paper, with the gecko at 0.45 opacity, a display-face title ("Prancha não encontrada", clamp(1.5rem, 3vw, 2rem), 700, -0.02em), a muted body line, and the back link. The empty catalog uses the same box with "Nenhum produto publicado." The copy states only what is true: the address does not match a published product.

### Focus and Selection
Focus is a 2px solid deep-magenta outline (the negative variant in dark mode): 8px offset around a whole plate link, 6px around the wordmark, 4px around the back link. Selection is a proof-yellow field with proof-ink text. The skip link is a yellow label that sits above the viewport until focused, then lands at the top gutter.

### Scroll Trail
A fixed 6px rail at the left edge, `pointer-events: none`. Its base is a dashed proof-rule pattern (1px line every 14px); over it, a magenta→cyan (56%)→yellow gradient scales from 0 to 1 on `animation-timeline: scroll(root block)`. It is CSS-only, no client component. Under `prefers-reduced-motion: reduce` the animation is removed and the static dashed rail remains. Never replace it with a JavaScript scroll listener.

### Contact Dock
A fixed stack of 48px circular links in the sheet's lower-right corner, mounted by `CatalogShell` and therefore present on every public page and absent from the admin. WhatsApp (`#25D366`) and Instagram (official gradient) each carry a white inline-SVG glyph, a 2px offset-paper border, and a 2px ink focus outline with 3px offset. DOM order is WhatsApp then Instagram, stacked downward; the dock sits above the safe-area inset. Each link opens in a new tab with `rel="noopener noreferrer"` and an accessible name ("Falar com a Calangos Gráfica no WhatsApp", "Abrir o Instagram da Calangos Gráfica"). A channel missing from configuration is omitted; with neither configured, the dock renders nothing. The WhatsApp link carries a generic greeting; Instagram is a profile link because the service cannot prefill a message. This is the only component using brand colours and the only circular surface.

### Raster Provenance
Every shipping raster and its source:
- **`public/logo.jpeg`** — copied unchanged from `docs/logo/Logo.jpeg` (1080×1080 JPEG, white ground, multicolour gecko above the "Calangos Gráfica" wordmark). Rendered only inside the white, slightly rotated masthead label.
- **`app/icon.jpeg`** — the same image, shipped as the favicon/app icon.
- **`public/gecko-mark.png`** — derived from `docs/logo/Logo.jpeg`: cropped above 57% of the logo's height to remove the wordmark, with alpha computed as `clamp((255 - min(r,g,b) - 20) / 40 * 255)`; bounding box x=47, y=385, w=984, h=234. A single-ink white-on-transparent mask consumed through CSS `mask-image` and painted with `background-color: var(--proof-ink)`, so the gecko always prints in the current ink. Derived in the browser Canvas; no ImageMagick or PIL dependency.
- **Product photography** — the only other image source is `product.photoUrl` from the API. It is free text and may be null; the seed has it null, so current plates show the designed ink field with a registration target.

Do not replace the gecko with a re-drawn vector, a recoloured logo, or an `<img>` of the full logo. Do not ship the logo JPEG cropped into a plate field.

## Do's and Don'ts

### Do:
- **Do** compose products as numbered plates with a rail, an image field, and a ruled spec line; the plate is the primary action.
- **Do** keep the palette to offset paper, proof ink, and the three process inks. Use a `-text` variant whenever an ink carries small type on paper.
- **Do** fill whole areas with an ink (image field, stamp, colour bar, selection) rather than scattering it as small accents.
- **Do** keep corners square (0 radius) and separate regions with 1px rules, raised-paper frames, or solid fields.
- **Do** set plate numbers, prices, stock counts, and category counts in tabular figures.
- **Do** use Bricolage Grotesque at 700–800 with negative tracking no tighter than -0.04em; use Archivo for body and spec text.
- **Do** keep the gecko as a single-ink mask at the rail foot and in empty states; `aria-hidden` it and let nearby text carry the meaning.
- **Do** keep apparatus labels ("prancha", "prova de catálogo", "prancha avulsa") as structural annotations in the rail or masthead, in pt-BR, uppercased by CSS.
- **Do** use drawn chevrons built from 1.5px borders, and keep the fixed 6px scroll trail CSS-only.
- **Do** record provenance for every raster before shipping it.
- **Do** keep the Contact Dock the only home for the channel brand colours and circular buttons, and let configuration decide which links it shows.

### Don't:
- **Don't** turn a plate into a card: no radius, no shadow, no grey image placeholder, no tile grid.
- **Don't** add a kicker or eyebrow above a product name or heading. Category belongs in the ruled spec line; the rail label is apparatus, not a reusable eyebrow.
- **Don't** use full-strength magenta, cyan, or yellow for small text on paper; use deep magenta text or deep cyan text.
- **Don't** flip the text colour on saturated fields in dark mode; the field stays fixed and the ink on it stays #17131A.
- **Don't** communicate stock by colour alone; the label, the field, and the rotation all state the level.
- **Don't** use Unicode arrow glyphs, emoji, icon packages, or generic pictograms. The drawn chevron, registration target, and gecko are the only mark vocabulary. The WhatsApp and Instagram glyphs inline in `ContactDock` are the sole brand-mark exception and may not appear elsewhere.
- **Don't** animate anything except the scroll trail and the plate's photo/arrow hover; no entrance animations, no parallax, no scroll-jacking.
- **Don't** let the admin inherit `.catalog` tokens or mount `CatalogShell`; the proof palette is scoped to public routes.
- **Don't** use a system display face or a second display family; the world is Bricolage Grotesque and Archivo.
- **Don't** add a quote, cart, checkout, or pricing affordance. Price and stock are stored facts shown as spec values.
