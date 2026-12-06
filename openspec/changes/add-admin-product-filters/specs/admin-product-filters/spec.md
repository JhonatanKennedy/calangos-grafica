# Spec Delta

## Purpose

Lets the shop owner narrow the console's product list by name, publication state, and stock
state, with the active filters kept in the URL so the view can be reloaded and shared.

## ADDED Requirements

### Requirement: Filter by product name

The console SHALL provide a text input that filters the product list to products whose `name`
contains the entered text. The match SHALL be case-insensitive, SHALL ignore diacritics (for
example, `impressao` matches `Impressão`), and SHALL ignore leading and trailing whitespace. An
empty input SHALL apply no name constraint.

#### Scenario: Partial and case-insensitive match

- **WHEN** the owner types `cart` into the name input
- **THEN** the list shows every product whose name contains `cart` in any letter case
- **AND** products whose name does not contain it are hidden

#### Scenario: Accent-insensitive match

- **WHEN** the catalogue contains `Impressão colorida` and the owner types `impressao`
- **THEN** `Impressão colorida` remains in the list

#### Scenario: Empty name applies no constraint

- **WHEN** the name input is empty or contains only whitespace
- **THEN** every product that matches the other active filters is listed

### Requirement: Filter by publication state

The console SHALL provide a publication filter with three options: all products, published
products only, and drafts only. The all option SHALL apply no publication constraint.

#### Scenario: Published only

- **WHEN** the owner selects the published-only option
- **THEN** only products whose `published` field is true are listed

#### Scenario: Drafts only

- **WHEN** the owner selects the drafts-only option
- **THEN** only products whose `published` field is false are listed

#### Scenario: All publications

- **WHEN** the owner selects the all option
- **THEN** published and draft products both remain eligible for the list

### Requirement: Filter by stock state

The console SHALL provide a stock filter with three options: all products, in stock, and out of
stock. A product SHALL count as in stock when its `quantity` is greater than zero and as out of
stock when its `quantity` is zero, using the stored stock count without interpreting it as a
package size. The all option SHALL apply no stock constraint.

#### Scenario: In stock only

- **WHEN** the owner selects the in-stock option
- **THEN** only products with a quantity greater than zero are listed

#### Scenario: Out of stock only

- **WHEN** the owner selects the out-of-stock option
- **THEN** only products with a quantity of zero are listed

#### Scenario: All stock states

- **WHEN** the owner selects the all option
- **THEN** products with any quantity remain eligible for the list

### Requirement: Filters combine

The active name, publication, and stock filters SHALL combine with AND: a product SHALL be
listed only when it satisfies every active filter. Selecting all for a filter SHALL leave that
filter out of the combination.

#### Scenario: Every active filter must match

- **WHEN** the name is `banner`, the publication filter is drafts-only, and the stock filter is
  out-of-stock
- **THEN** the list shows only draft products with a name containing `banner` and a quantity of
  zero

#### Scenario: Clearing one filter widens the result

- **WHEN** the owner switches the stock filter from out-of-stock to all while the other filters
  stay active
- **THEN** the list includes the matching in-stock products as well

### Requirement: Filter state lives in the URL

The console SHALL serialise the active filters into the page's query string and SHALL restore
them when the page loads with those parameters. Default values — an empty name and both all
options — SHALL be omitted from the URL. Reloading the page and using the browser's back and
forward navigation SHALL restore the filter state that the URL represents.

#### Scenario: Filtered view survives a reload

- **WHEN** the owner sets the publication filter to drafts-only, which writes a query parameter
- **AND** reloads the page
- **THEN** the drafts-only filter is still selected and the list is still filtered

#### Scenario: Default view has a clean URL

- **WHEN** no filter is active
- **THEN** the URL carries no filter query parameters

#### Scenario: Back navigation restores the previous filters

- **WHEN** the owner changes a filter and then navigates back in the browser
- **THEN** the controls and the list reflect the filters from before that change

### Requirement: Clear filters and explain an empty result

When at least one filter is active, the console SHALL offer an action that clears every filter
and returns to the unfiltered list. When filters exclude every product, the console SHALL say
that no product matches the filters, SHALL keep the filter controls available, and SHALL show the
filtered count against the total. This message SHALL be distinct from the message shown when the
catalogue itself has no products.

#### Scenario: Clear every filter

- **WHEN** the list is filtered and the owner activates the clear action
- **THEN** the name is emptied, both filters return to all, and every product is listed

#### Scenario: Filters match nothing

- **WHEN** the catalogue has products but no product matches the active filters
- **THEN** the console says that no product matches the filters
- **AND** the filter controls remain available
- **AND** the count reads zero of the total, such as `0 de 12 produtos`

#### Scenario: Empty catalogue is not a filter result

- **WHEN** the catalogue has no products at all
- **THEN** the console shows the empty-catalogue message rather than the no-match message

### Requirement: Filtering stays in the admin and needs no new request

Filtering SHALL operate on the product list the console already loaded and SHALL NOT issue an
additional products request when a filter changes. The filter controls and filtered results
SHALL exist only under `/admin`; no public route or public API response SHALL change.

#### Scenario: Changing a filter does not refetch

- **WHEN** the owner changes any filter after the list has loaded
- **THEN** the list updates immediately without a new request for the product list

#### Scenario: Public surface is untouched

- **WHEN** a visitor loads the public catalog or a product page
- **THEN** no filter control is shown and the products shown are unaffected by the owner's
  filter state
