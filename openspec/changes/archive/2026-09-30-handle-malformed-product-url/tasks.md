# Tasks

## 1. The fetcher learns the second rejection

- [x] 1.1 In `apps/web/lib/catalog.ts`, name the API's two rejection statuses as constants beside
      the existing `NOT_FOUND` and make `fetchProduct` resolve to `null` for both, so an
      identifier the API called malformed and one it called absent reach the page as the same
      answer. Verify with unit tests in `apps/web/lib/catalog.spec.ts`, one per status, that each
      resolves to `null` rather than throwing — the `404` case already has a test and the `400`
      case is the behaviour this change exists to add (design D2).

      Done: `MALFORMED_IDENTIFIER` (400) and `NOT_FOUND` (404) name the two, and
      `NO_PRODUCT_STATUSES` is the single list `fetchProduct` consults, carrying the comment that
      says why a `400` may be read this way and what would invalidate that. The `404` test became
      a two-case table; a third test answers `400` with a body that is not a product and asserts
      `null`, which proves the rejection was recognised rather than handed to the parser. Web unit
      suite 52 → 54.
- [x] 1.2 Add unit tests pinning the answers that must still throw, so the guard cannot be widened
      by accident: a `500`, a `503`, an unreachable API (`fetch` rejecting), and a `200` whose body
      does not parse as a product. Verify each throws, and — having written them — loosen the
      guard to accept the four and confirm the suite goes red, then put it back. A test that
      cannot fail is not pinning anything (design D2, Risks).

      Done: web unit suite 54 → 62. The near-miss statuses are `it.each` over `500`, `502` and
      `503` (the faults) plus `429`, `401` and `403` — the last three chosen deliberately, since
      they are what a reader might expect to join `400` and `404`, and a `401` quietly rendered as
      "no such product" is the exact failure this pins. Alongside them: `fetch` rejecting, and a
      `200` whose body is `{ products: [] }`.

      The mutation check: replacing the guard with `response.status < 500` turned the suite red
      with exactly five failures — `returns the parsed product`, both `200` cases, and `401`/`403`/
      `429` — while the `5xx` cases stayed green, which is the right half to keep. Guard restored
      and re-run green at 62.

## 2. The page and its comment

- [x] 2.1 Update the doc comment on `apps/web/app/produtos/[id]/page.tsx`. It currently states
      that the fetcher resolves to `null` only when the API answers `404`, and that anything which
      is not a `404` stays an exception — both of which this change makes false. Verify the comment
      describes the code as it now behaves, still gives the reason a genuine fault is not
      translated into a not-found page, and that no executable line of the file needed to change
      (design D1).

      Done: the comment now says `fetchProduct` resolves to `null` whenever the API says there is
      no product at the address, names all three cases that reach it (no published product, no
      product at all, not a well-formed identifier), and points at `lib/catalog.ts` as the place
      the rule lives. It keeps the reason a fault is not translated. Grepping the non-comment lines
      shows them unchanged — the only difference is that the function moved from line 25 to line 27
      because the comment grew by two lines. Lint and `format:check` clean.

      Worth recording, because it bit: the repo's ESLint runs `no-unused-vars` with
      `args: 'after-used'`, so an unused `_case` in the *last* position is still an error. The
      existing `it.each` tables in this file pass only because their `_label` precedes a used
      argument. The two new tables follow that same label-first shape.

## 3. Integration checks

- [x] 3.1 Against a running `npm run dev`, verify the reported defect is gone and the two
      rejections are indistinguishable: `/produtos/nao-e-um-identificador` answers `404` rather
      than `500`; `/produtos/:id` for an identifier belonging to no product and for the
      unpublished seed product also answer `404`, with the same body as each other and as the
      malformed case; and a published identifier still answers `200` with its product rendered.

      Done, re-run on a fresh stack after the spec amendment below so the evidence matches the
      final criterion. Statuses: malformed `404` (was `500`, the reported defect), unknown `404`,
      unpublished `404`, published `200` rendering `Cartaz A3`. The API is unchanged — malformed
      still `400`, unknown still `404` — so the translation is entirely in the page, as designed.

      This task's wording said "the same body", and **that criterion was unreachable**, which the
      run exposed. Raw response bodies differ: `14153`, `14181`, `14181` bytes. Next injects
      `self.__next_r="…"` into every response as a fresh per-request random — two requests for the
      *same* URL differ too (`55e251d0…` against `904f362d…`, same length) — and its flight payload
      echoes the request's own path segment. With the flight payload removed, all three rendered
      documents are `3574` bytes with the identical `sha256` of `b2b6ccaf7a5c993f`.

      Raised with the user rather than retested quietly as a pass, since narrowing a specified
      behaviour to fit is exactly what this workflow forbids. The user chose to amend the spec: the
      scenario now requires the same status and the same rendered not-found document, the
      requirement states why raw bytes are the wrong comparison, and design D3 records the
      measurement. The flight payload echoes only what the caller supplied, so nothing about
      whether a product exists leaks either way.
- [x] 3.2 Verify `npm run lint`, `npm test`, `npm run test:integration`, `npm run format:check`
      and `npm run build` all pass, and that the build still succeeds with no API and no Postgres
      running and the route table still reporting `/` and `/produtos/[id]` as server-rendered on
      demand rather than static — the property design D9 of `add-product-catalog` chose, which this
      change must not have disturbed.

      Done: lint clean, `format:check` clean, API unit 23 + web unit 62, integration 45 — the last
      one against a real Postgres, so the API side is unchanged in fact and not only by intention.
      With `:3000`, `:3001` and `:5432` all confirmed silent and the three output directories
      deleted, `npm run build` succeeds and the route table still reads `ƒ /`, `ƒ /produtos/[id]`,
      `○ /_not-found`. Nothing was prerendered and no API was reached, so D9's property survives.
- [x] 3.3 Verify the fault path is still visible, which is the requirement this change could break
      by being too generous: with the API stopped, neither `/` nor `/produtos/:id` for a
      *published* identifier answers `404`. A not-found page standing in for an outage is the
      failure this guards against (spec `catalog-pages`, second requirement).

      Done, and it is the check worth having run: with the web app up and `:3000` refusing every
      connection, `/` answers `500`, `/produtos/<published uuid>` answers `500`, and
      `/produtos/nao-e-um-identificador` answers `500` as well — not `404`. The third one is the
      interesting case: an unreachable API means there is no status to read, so the malformed URL
      cannot be recognised as one, and it correctly fails rather than turning into a quiet
      not-found page. The two-translation rule has not leaked into a general one.
