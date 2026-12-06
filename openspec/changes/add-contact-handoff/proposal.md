# Proposal

## Why

The catalog answers what a product is, what it costs, and whether it is available — but a
visitor who decides to buy has nowhere to go. The only path to the shop is leaving the catalog
and finding its contact elsewhere. A chat hand-off turns that intent into a conversation
without building checkout, orders, or payment into the ERP.

## What Changes

- On `/produtos/:id`, a quantity control (whole units, `1..quantity`) and a single purchase
  action that opens WhatsApp with a prefilled pt-BR message: product name, unit price, and
  quantity. The message carries **no computed total** — `price` stays stored data, and the shop
  confirms the total in the conversation.
- An out-of-stock product replaces the quantity control with "Perguntar disponibilidade", whose
  message asks about availability without a quantity.
- Every **public** page — catalog, product plate, and the product 404 — gains a fixed contact
  dock in the lower-right: two brand-styled circular links, WhatsApp and Instagram. WhatsApp
  opens a chat with a short generic greeting; Instagram opens the shop's profile.
- Contact values come from the root `.env` (`WHATSAPP_PHONE`, `INSTAGRAM_HANDLE`), read on the
  server and passed as props. A missing channel is omitted from the dock; the purchase action
  requires WhatsApp, so the panel does not render without it.
- `apps/web/DESIGN.md` records a sanctioned **Contact Dock Exception**: brand colours are
  allowed only in this fixed overlay; the sheet's palette, type, and plate vocabulary are
  unchanged.
- No API, database, admin, or auth changes.

## Capabilities

### New Capabilities

- `contact-handoff`: the public catalog's purchase hand-off — the quantity choice, the message
  composed from stored product data, the WhatsApp deep link, the floating contact dock, and the
  configuration that supplies the shop's channels.

### Modified Capabilities

- None. Existing catalog behavior — published products, the exact public field list, stored
  prices, ordering, filtering, and 404 handling — is untouched.

## Non-goals

- **No cart, order, quote, reservation, payment, or stock movement.** Nothing is persisted;
  the conversation happens outside the app.
- **No Instagram in the purchase action.** Instagram cannot prefill a direct message, so it is
  only a contact link in the dock.
- **No computed total or any derived monetary field.** The message states unit price and
  quantity; total remains the shop's answer.
- **No new endpoints.** No route under `/api/public` or `/api/admin` is added or modified.
- **No product field changes.** No new field is stored or exposed, so the public whitelist is
  unchanged.
- **No admin change.** The dock is mounted by `CatalogShell`, which the admin never mounts, and
  contact values are not editable in the console.
- **No new dependency.** The two glyphs are inline SVG.
- **No contact page, FAQ, or site-wide footer restructure** beyond reserving room for the dock.

## Endpoints Touched

None. Every part of this change is public-page markup plus server-read configuration; no
`/api/public` or `/api/admin` route changes.

## Public / Admin Boundary

No boundary change. The shop's phone number and handle are public by definition and are
rendered only on public routes. The admin keeps its own surface and never imports catalog code.

## Impact

- `apps/web`: the product page, `CatalogShell`, new presentation components, a pure library
  module with unit tests, styles, `.env.example`, and `DESIGN.md`.
- `apps/api`: none.
- Deploy: production must set `WHATSAPP_PHONE` and `INSTAGRAM_HANDLE`; without WhatsApp the
  purchase panel is absent.
