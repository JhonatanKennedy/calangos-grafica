# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary — the shop's customer (B2C).** A person who needs printed material —
business cards, banners, posters, stickers — and is browsing what Calangos
Gráfica offers. They arrive from a phone link or a search, not to check out
online: the catalog tells them what exists, what it costs, and whether it is in
stock.

**Secondary — the shop admin.** One person who keeps the catalog current through
`/admin`: creates products, sets price and stock, and controls whether each one is
published.

## Product Purpose

A deliberately narrow ERP for a print shop. The admin registers products and
chooses which ones are published; public visitors browse the published ones. It
exists to answer "what does the shop make, what does it cost, and is it
available?" — not to become an e-commerce platform.

Success means a customer can find and understand a product without an account,
a cart, or a quote request, and the admin can keep the catalog truthful.

## Positioning

The catalog is the product. There is no pricing engine, no quote flow, no orders,
no invoicing, and no inventory movement. `price` is stored data, never computed;
`quantity` is a stock count, not a package size. A general e-commerce platform
would be a worse fit for a shop whose job here is simply to show what it makes.

## Operating Context

- Language: the interface and product categories are pt-BR.
- Product families in the seed: Cartões, Banners, Cartazes, Adesivos.
- Prices are decimal strings; stock is a count.
- The public catalog is server-rendered on demand; the admin is client-rendered
  and cookie-authenticated for a single account.
- The repository requires every surface to work in light and dark themes.

## Capabilities and Constraints

- Public routes: `/` and `/produtos/:id`. Admin routes live under `/admin`,
  behind a cookie-authenticated guard.
- `category` is a free-text label on the product; no category route is
  implemented today.
- `photoUrl` is nullable. The shop confirmed that most products will have real
  photos.
- No global client store; server state in the admin belongs to TanStack Query.
- Do not add a quote, order, or checkout flow without an explicit decision to
  change the product's scope.
- Undecided: no formal accessibility standard has been agreed.

## Brand Commitments

- Name: **Calangos Gráfica**.
- The only binding visual asset is `docs/logo/Logo.jpeg`: a multicolour gecko
  drawn in overlapping gradients, above the wordmark "Calangos Gráfica". The
  shop confirmed there is no other brand reference; the visual identity must be
  derived from this logo alone.
- Do not invent testimonials, customer counts, certifications, or delivery
  claims.

## Evidence on Hand

- A seed catalog of seven real-looking products across four categories, with
  prices and stock counts (`apps/api/prisma/seed.mjs`).
- No product photography yet; every seeded product has `photoUrl: null`.
- The logo: a 1080×1080 JPEG on white (`docs/logo/Logo.jpeg`). No vector source,
  no brand manual.

## Product Principles

1. The catalog is the product — resist e-commerce scope.
2. Every product answers three questions: what it is, what it costs, and whether
   it is available.
3. The public surface serves customers; the admin serves one person and may be
   utilitarian.
4. Price and stock are stored facts, never computed or inferred.
5. The identity should feel like a print shop with personality, not a generic
   SaaS dashboard.

## Accessibility & Inclusion

No product-specific requirement was confirmed. The repository's light/dark
requirement applies; contrast should be treated as a working floor and verified
in the design work.
