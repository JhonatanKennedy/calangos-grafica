# Design

## Context

See `proposal.md` for motivation and `specs/contact-handoff/spec.md` for requirements.

The public surface is three Server Components rendered through `CatalogShell` (`app/page.tsx`,
`app/produtos/[id]/page.tsx`, `app/produtos/[id]/not-found.tsx`). The product page already
fetches the published `Product` and formats its price in `lib/format-price.ts`. The admin tree
never mounts `CatalogShell`, so the shell is the public-only boundary a contact dock can ride on.

The catalog is server-rendered per request (`requestOrigin()` reads headers), so a change to the
contact configuration takes effect on the next request without a rebuild.

## Goals / Non-Goals

**Goals:**

- Turn the product page's price and stock into a one-tap conversation, with no client store and
  no new dependency.
- Keep every rule that can be tested in pure functions under `apps/web/lib/`.
- Mount the dock once, on the shell, so it covers every public page and no admin page.

**Non-Goals:**

- No server-side contact module, API route, DTO, service, or repository — **there is no new
  backend code**, and no contract change in either `contracts.ts` file.
- No persistence of the chosen quantity; a reload starts at one unit.
- No cart, order record, computed total, or stock movement.
- No admin editor for the contact channels.

## Decisions

### D1 — A chat hand-off, expressed as a deep link, not a checkout

The purchase action is an `<a>` whose `href` is recomposed from the selected quantity. There is
no click handler, no `window.open`, and no intermediate route. One activation is one navigation
to `https://wa.me/<number>?text=<encoded message>`; the quantity is never sent to our servers.

Alternative considered: a POST to the API that logs an "intent" before redirecting — rejected.
It would add an endpoint, an admin-visible record, and a persistence decision for a feature whose
whole point is to stay outside the ERP's non-goals.

### D2 — Message content, composed from stored data only

A pure function builds the message from the product's `name`, its formatted `price`, and the
chosen quantity:

```
Olá! Quero comprar:

Cartaz A3 — R$ 12,50 cada
Quantidade: 3 unidades

Pode confirmar a disponibilidade e o total?
```

The out-of-stock action uses a second function: `Olá! Gostaria de saber se o produto Cartaz A3
está disponível.` The dock's WhatsApp button uses a constant greeting: `Olá! Vim pelo catálogo
da Calangos Gráfica.`

The price string arrives already formatted and is interpolated, never parsed; the function
performs no arithmetic, so no total can appear by accident. A unit test asserts the message
contains the product name, the price string, and the quantity, and that it contains no computed
amount — the test is written against the spec's "price is stored data" rule.

### D3 — One client leaf: the buy panel

`components/BuyPanel/index.tsx` is the only `'use client'` file in this change. It owns the
selected quantity in `useState` and renders a − / value / + stepper plus the anchor. Everything
else — page, shell, dock, plate — stays server-rendered, so the catalog's HTML still ships
complete to a crawler.

The panel is rendered by the product page **below** `ProductPlate`, not through the plate's
`action` slot: that slot is `aria-hidden` because on the catalog it duplicates a link's own
label, and an interactive control must never live inside `aria-hidden`.

Clamping is a pure function, `clampQuantity(current, direction, stock)` in `lib/contact.ts`, so
the boundaries (`0`, `1`, `stock`, `stock + 1`) are unit-tested without rendering.

The quantity is not put in the URL. It is transient UI state; sharing a product link should
share the product, not someone else's draft order.

### D4 — Configuration read on the server, never `NEXT_PUBLIC_`

`lib/contact-config.ts` reads `WHATSAPP_PHONE` and `INSTAGRAM_HANDLE` once per render and
returns a normalized `{ whatsapp: string | null, instagram: string | null }`:

- `WHATSAPP_PHONE` is international digits (`5511999999999`, Brazil's 55 included). Non-digits
  are stripped before validation; the value is accepted only at 10–15 digits.
- `INSTAGRAM_HANDLE` accepts an optional leading `@`; accepted only at 1–30 of `[A-Za-z0-9._]`.

Normalization lives in `lib/contact.ts` as pure functions; `lib/contact-config.ts` only binds
them to `process.env`. No `NEXT_PUBLIC_` prefix: the values are needed by server components that
pass final hrefs/props down, and keeping them out of the client bundle mirrors how the app
already treats configuration.

`ContactDock` (server component) reads the config itself; the product page reads the same config
for `BuyPanel`. The read is cheap and deterministic, and both paths use the same parser.
Missing or invalid values produce `null`, and `null` omits the channel — it never renders a dead
link.

Since the pages are dynamically rendered, editing `.env` changes the site on the next request;
production sets the two variables on the web service.

### D5 — The dock mounts in `CatalogShell`

`components/ContactDock/index.tsx` renders `<nav aria-label="Contato">` with up to two 48px
circular links, fixed bottom-right. `CatalogShell` renders it after the colophon. Because the
admin never mounts `CatalogShell`, there is no admin exclusion branch to forget — the boundary
is structural.

Visual treatment (the sanctioned "Contact Dock Exception" in `DESIGN.md`):

- WhatsApp: solid `#25D366` field, white glyph. Instagram: the official four-stop gradient
  (`#FEDA77 → #F58529 → #DD2A7B → #8134AF → #515BD4`), white glyph. These are the only fixed
  brand colours outside the proof tokens; they live in the dock's own
  `styles.module.css` and nowhere else.
- A 2px paper-coloured ring separates each circle from whatever is behind it; a 2px ink
  `:focus-visible` outline sits outside the ring, so focus reads on any background and in both
  themes.
- Glyphs are inline SVG (no dependency). Each link has an accessible name
  (`Falar com a Calangos Gráfica no WhatsApp`, `Abrir o Instagram da Calangos Gráfica`), and
  opens with `target="_blank" rel="noopener noreferrer"`.
- The stack uses `bottom: max(1rem, env(safe-area-inset-bottom) + 0.75rem)` and the colophon
  reserves bottom padding, so the fixed overlay never covers the sheet's own content.
- With no motion: colour and ring only; the links do not animate.

Alternative considered: mounting the dock in the root layout — rejected, because the root layout
also wraps `/admin`, which the specs require to be free of it (and which must not download
public-shell markup it doesn't use).

### D6 — Instagram is a profile link only

Instagram does not accept a prefilled DM from a web link, so its dock link opens
`https://instagram.com/<handle>` and nothing more. The purchase action never mentions Instagram,
which keeps the two channels' capabilities honest.

## Public / Admin Boundary

No `/api/public` or `/api/admin` route is added or changed. The only product data touched is the
already-public `name`, `price`, and `quantity`. The admin tree does not mount `CatalogShell`,
does not import the contact components, and gains no code.

The change does not touch `/api/admin`, so it does not touch the auth cookie: no request from a
public page runs under `/api/admin`, the cookie's `Path=/api/admin` stays as it is, and no
contact code reads or writes the session.

## Risks / Trade-offs

- **Stock changes between render and conversation** → the message already asks the shop to
  confirm availability and total; the plate's stock is a snapshot of the render, not a
  reservation.
- **A misconfigured number silently disables buying** → the parser validates digits 10–15 and
  the spec requires omission rather than a dead link; `.env.example` documents the exact format
  and a unit test covers rejection cases. Production checks the page once after setting it.
- **White glyphs on brand-coloured fields have low luminance contrast** → accepted as a brand
  logotype treatment (the shape and accessible name carry the meaning); the paper ring and the
  focus outline provide the boundary against the page. Recorded as an exception in `DESIGN.md`.
- **Fixed overlay on small screens** → reserved colophon padding and safe-area inset; verified at
  phone width during implementation.
- **Sending the user out of the tab** → `target="_blank"` keeps the catalog open; `noopener`
  prevents the opened page from touching `window.opener`.

## Migration Plan

1. Ship the web app; no API or database migration.
2. Set `WHATSAPP_PHONE` and `INSTAGRAM_HANDLE` on the deployed web service (Cloud Run env), then
   redeploy/restart so they are present.
3. Rollback: remove the variables (channels and purchase action disappear; pages still render)
   or revert the deploy. No data exists to clean up.
