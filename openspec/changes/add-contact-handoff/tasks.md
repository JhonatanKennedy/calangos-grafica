# Tasks

## 1. Contact Rules and Configuration

- [x] 1.1 Add `apps/web/lib/contact.ts` with pure functions: parse `WHATSAPP_PHONE` (strip
      non-digits, accept only 10–15 digits), normalize `INSTAGRAM_HANDLE` (optional `@`,
      `[A-Za-z0-9._]`, 1–30 chars), build the `wa.me` and `instagram.com` URLs, compose the
      purchase, availability, and greeting messages, and clamp the quantity. Add
      `apps/web/lib/contact.spec.ts` covering the boundaries: rejected empty/short/long numbers,
      `+55 (11) 99999-9999` normalizing to digits, handle `@` stripping, quantity at `0`, `1`,
      `stock`, and `stock + 1`, and messages containing name, formatted price, and units with no
      computed total. Verify `npm run test -w apps/web` passes.
- [x] 1.2 Add `apps/web/lib/contact-config.ts` that reads `WHATSAPP_PHONE` and
      `INSTAGRAM_HANDLE` through the parsers and returns `{ whatsapp, instagram }`, both
      nullable. Add `apps/web/lib/contact-config.spec.ts` setting and clearing `process.env` per
      test to assert present, missing, and invalid values. Verify `npm run test -w apps/web`
      passes.
- [x] 1.3 Document both variables in the root `.env.example` with the accepted formats and a
      note that the WhatsApp value is required for the purchase action. To exercise later tasks,
      set local values in `.env`. Verify the file lists both names and every spec scenario about
      a missing channel has a corresponding unit test.

## 2. Contact Dock

- [x] 2.1 Create `apps/web/components/ContactDock/index.tsx` and
      `styles.module.css`: a fixed `<nav aria-label="Contato">` with 48px circles for WhatsApp
      (`#25D366`) and Instagram (official gradient), white inline-SVG glyphs, 2px paper ring, ink
      focus outline, accessible names, `target="_blank" rel="noopener noreferrer"`, safe-area
      bottom inset, and a reserved gap at the sheet's foot. Render only the channels that
      `lib/contact-config.ts` returned. Verify `npm run build -w apps/web` passes and the dock
      appears bottom-right at desktop and phone widths without covering the colophon.
- [x] 2.2 Mount `ContactDock` in `CatalogShell` after the colophon and add the colophon's
      reserved bottom padding. Verify the catalog, a product page, and a missing product all
      show the dock, while `/admin` and `/admin/login` show none.
- [x] 2.3 Record the **Contact Dock Exception** in `apps/web/DESIGN.md`: the two fixed brand
      colours are allowed only inside `ContactDock`, the dock is a public-surface component, and
      the proof tokens are unchanged. Add `ContactDock` to the components list. Verify by reading
      the section back and confirming no other component uses those colours.

## 3. Buy Panel

- [x] 3.1 Create `apps/web/components/BuyPanel/index.tsx` (client leaf) and
      `styles.module.css`: a − / value / + quantity stepper using `clampQuantity`, and a single
      anchor to the composed WhatsApp URL. In stock, label the action "Comprar"; at zero stock,
      render "Perguntar disponibilidade" with the availability message and no stepper. Keep the
      panel styled as part of the plate (ruled, no card). Verify against the running app: default
      is 1 unit, the buttons stop at the bounds, and the link carries the encoded message with
      name, formatted price, and quantity.
- [x] 3.2 Render `BuyPanel` on `apps/web/app/produtos/[id]/page.tsx` below `ProductPlate`,
      passing the formatted price and the WhatsApp number from `readContactConfig()`. Render
      nothing when the number is absent. Verify a published in-stock product opens `wa.me` in a
      new tab with the right message; temporarily set the product's quantity to 0 and confirm
      the inquiry variant; unset `WHATSAPP_PHONE` and confirm the panel is absent with no error.
- [x] 3.3 Add a unit test to `apps/web/lib/contact.spec.ts` asserting the purchase message for 1
      unit and for a full-stock quantity differs only in the quantity line and still contains no
      computed total. Verify with `npm run test -w apps/web`.

## 4. Integration Checks

- [x] 4.1 Run `npm run lint`, `npm run test`, and `npm run build` from the repo root and confirm
      all pass, including the untouched API workspace.
- [x] 4.2 Confirm the change stayed inside its boundary: `git diff --stat` shows no edits under
      `apps/api/`, both `contracts.ts` files are unchanged, and no `package.json` gained a
      dependency. Verify by inspecting the diff.
- [x] 4.3 Walk the public site with both channels configured: catalog, product, and 404 show the
      dock; the dock on the catalog opens a generic greeting; the purchase action opens the
      product message with the chosen quantity; the out-of-stock product shows the inquiry. Log
      in to `/admin` and confirm no dock, no purchase code, and the console working as before.
