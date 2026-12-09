---
version: 1
slug: "apps-web-app-page-tsx"
primary_target: "apps/web/app/page.tsx"
related_targets: ["apps/web/app/produtos/[id]/page.tsx"]
---

# Surface brief — public catalog

- **Scope:** `/` and `/produtos/:id`. The admin is out of scope this round and inherits tokens later.
- **Visitor mode:** Experience. The catalog is the print shop's work; the products lead.
- **Audience:** a B2C customer, usually on a phone, deciding what to order from Calangos Gráfica.
- **Job:** understand what each product is, what it costs, and whether it is available.
- **Action:** open a product plate; the plate itself is the link.
- **Proof/content:** the seven seeded products (Cartões, Banners, Cartazes, Adesivos), real prices and stock, and the real logo at `docs/logo/Logo.jpeg`.
- **Constraints:** pt-BR UI; light and dark themes; no new dependencies; no pricing, cart, quote or order flow.
- **Chosen direction:** Catálogo-prova — the catalog as a print proof sheet.
- **Memorable moment:** the stock stamp on each plate and the colour trail that follows the plates as the visitor scrolls.

## Direction contract

**THESIS:** The catalog is a print proof sheet: every product is a numbered plate in a specimen, never a card in a shop grid. The category's white-card e-commerce grid is refused.

**OWN-WORLD:** Offset paper (`#F6F1E7`) and proof ink (`#17131A`) as ground; magenta (`#E5177B`), cyan (`#17B0A7`) and proof yellow (`#FFD23F`) as full-strength fields, not scattered accents. Hairline rules, crop marks, registration targets, a colour bar, and plate numbers. Display in Bricolage Grotesque; body and spec lines in Archivo with tabular figures. Dark mode is the negative proof: a barita-black ground with the same inks. The gecko is a structural registration unit, never a sticker.

**STORY:** The visitor sees a shop that understands print. Each plate answers what the product is, what it costs, and whether it is available as a spec a customer could sign off. They scroll plate to plate; category is an index line; stock is a stamped state.

**FIRST VIEWPORT:** A full-bleed paper sheet. A thin colour bar with crop and registration marks runs across the top; the masthead "CALANGOS GRÁFICA" sits at display scale with a small "catálogo de produtos" line and the real logo on a white label. Plate 01 fills the width below: a giant number at the left, the product image as the plate's ink field (or a designed empty frame), the name at display scale, and a ruled spec line carrying categoria, preço and estoque. The plate is the primary action.

**FORM:** Catálogo-prova, position 6 of 7 grounded directions, seed key `1f74d4be`.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
