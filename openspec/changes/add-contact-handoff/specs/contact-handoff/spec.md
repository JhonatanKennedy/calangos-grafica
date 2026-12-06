# Spec Delta

## Purpose

Lets a visitor turn a catalog product into a conversation with the shop — choosing a quantity
and opening WhatsApp with a prefilled pt-BR message — and keeps the shop's channels one tap away
on every public page.

## ADDED Requirements

### Requirement: Quantity choice on an in-stock product page

An in-stock product page SHALL offer a whole-number quantity control, defaulting to one unit,
that cannot go below one or above the product's stored `quantity`. The control SHALL be absent
when `quantity` is zero.

#### Scenario: Default quantity

- **WHEN** a visitor opens the page of a published product whose `quantity` is greater than zero
- **THEN** the quantity control shows 1 unit

#### Scenario: Increase stays within stock

- **WHEN** the visitor increases the quantity repeatedly
- **THEN** the value stops at the product's stored `quantity`

#### Scenario: Decrease stays above zero

- **WHEN** the visitor decreases the quantity at 1 unit
- **THEN** the value remains 1

#### Scenario: Out-of-stock product offers no quantity

- **WHEN** the product's stored `quantity` is zero
- **THEN** the page shows no quantity control

### Requirement: Purchase hand-off opens WhatsApp with a prefilled message

The product page SHALL present one purchase action. Activating it SHALL open WhatsApp in a new
tab with a pt-BR message naming the product, its unit price exactly as stored and displayed on
the plate, and the chosen quantity in units, ending with a request to confirm availability and
total. The message SHALL NOT contain a computed total or any other derived monetary value.

#### Scenario: Message names the product, price, and quantity

- **WHEN** the visitor activates the purchase action on a product named "Cartaz A3" priced at
  "R$ 12,50" with 3 units chosen
- **THEN** the WhatsApp conversation opens in a new tab with a message that names "Cartaz A3",
  states "R$ 12,50", and states 3 units

#### Scenario: No computed total

- **WHEN** the purchase message is composed for any product and quantity
- **THEN** it contains no total, subtotal, or other figure derived from multiplying price by
  quantity

#### Scenario: Single redirect per activation

- **WHEN** the visitor activates the purchase action once
- **THEN** exactly one WhatsApp conversation is opened, carrying the composed message

### Requirement: Out-of-stock product offers an availability inquiry

When the product's stored `quantity` is zero, the purchase action SHALL instead read as an
availability inquiry and SHALL compose a pt-BR message that names the product and asks whether
it is available, without a quantity or a price total.

#### Scenario: Inquiry message omits quantity

- **WHEN** the visitor activates the availability inquiry on an out-of-stock product
- **THEN** the WhatsApp message names the product and asks about availability without stating a
  chosen quantity

### Requirement: Contact dock on every public page

Every public page — catalog, product plate, and product 404 — SHALL show a fixed contact dock
with a WhatsApp link and an Instagram link. The WhatsApp link SHALL open a conversation with a
short generic pt-BR greeting; the Instagram link SHALL open the shop's configured profile. Both
links SHALL open in a new tab, have an accessible name, and be reachable by keyboard. The dock
SHALL NOT appear on `/admin/*` pages.

#### Scenario: Dock appears on all public routes

- **WHEN** a visitor opens the catalog, a product page, or a missing product
- **THEN** the WhatsApp and Instagram links are present in the fixed dock

#### Scenario: Instagram opens the profile

- **WHEN** the visitor activates the Instagram link
- **THEN** the shop's Instagram profile opens in a new tab, with no prewritten message

#### Scenario: Dock does not cover content

- **WHEN** the dock is shown at the bottom of a page
- **THEN** the page's own content, including the colophon, remains readable and reachable

#### Scenario: Admin shows no dock

- **WHEN** an administrator opens any `/admin/*` page
- **THEN** the contact dock is not rendered

### Requirement: Contact channels come from configuration

The shop's WhatsApp number and Instagram handle SHALL be read from server-side environment
configuration. A channel whose configured value is absent or invalid SHALL be omitted from the
dock. When no valid WhatsApp number is configured, the product page SHALL omit the purchase
action entirely rather than render a link that cannot open a conversation.

#### Scenario: Missing Instagram handle

- **WHEN** no Instagram handle is configured
- **THEN** the dock shows only the WhatsApp link

#### Scenario: Missing WhatsApp number

- **WHEN** no valid WhatsApp number is configured
- **THEN** the dock omits the WhatsApp link and the product page omits the purchase action

### Requirement: Hand-off exposes no new product data

The purchase message and the dock SHALL use only the existing public product fields `name`,
`price`, and `quantity`, each with the meaning it already has. The change SHALL NOT add a
product field, expose a product field not already public, or compute derived values from stored
ones.

#### Scenario: Message carries only public fields

- **WHEN** the purchase message is composed
- **THEN** product data in it is limited to `name`, `price` as stored, and `quantity` in units,
  and no new field is read or returned

#### Scenario: Price is not recomputed

- **WHEN** the message states the price
- **THEN** the value is the product's stored `price` as shown on the plate, not a value derived
  from it
