# PR #117 search page: browser QA

Unpublished draft theme `212762788172` ("Draft - search page PR117") on the international store, checked on 2026-12-09.
Every check first confirmed `Shopify.theme.id === 212762788172` and `Shopify.theme.role === 'unpublished'`.

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | Header search, type "bunda": dropdown shows "Zobraziť všetky výsledky" | Pass | `01-predictive-view-all.png` |
| 2 | Enter with no suggestion highlighted goes to `/search?q=bunda&type=product&…` | Pass: 449 results, 24 cards, 14 activity pills, sort relevance/price, load more | `02-search-results-desktop.png` |
| 3 | Arrow down + Enter still opens the highlighted product | Pass: opened `/products/damska-zateplena-vesta-…` | — |
| 4 | Sort (price ascending) via AJAX | Pass: URL has a single `q`/`type`, cards re-sorted | — |
| 5 | Load more | Pass: 48 cards, 48 unique products, next URL keeps `type=product` | — |
| 6 | Sidebar filter (Pohlavie: muži) via AJAX | Pass: 448 → 237, active tags shown, clear-all keeps the search scope | `03-search-filter-sort-ajax.png` |
| 7 | Pill, filter and load-more links keep `type=product` | Pass | — |
| 8 | 0 results with `"zz&qq<b>"` | Pass after fix: text shown once-escaped, no injected tag, empty-state copy | `04-no-results-special-chars.png` |
| 9 | 0 results caused by filters (price ≤ 1) | Pass: "Nenašli sa žiadne produkty / remove all" link to the unfiltered search | — |
| 10 | URL without `type=product` (e.g. `/search?q=…` from the EComposer blog form) | Pass: reloads with the product scope | — |
| 11 | Mobile 390×844: header search icon submits, dropdown has the link, no horizontal scroll | Pass: 204 results for "mikina" | `05-mobile-predictive.png`, `06-mobile-search-results.png` |
| 12 | German locale (`shop.northfinder.com/de/search?q=jacke`) | Pass: translated header, sort and breadcrumb; product links keep `/de/` | `08-search-de.png` |
| 13 | Collection regression (`/collections/panske-oblecenie-bundy`, filtered + sorted section HTML, draft vs live theme `190888247628`) | Pass: same 424 element signatures (same hash), same 24 products in the same order, 185 total | `07-collection-regression.png` |
| 14 | 0 results for "9999999999" (desktop and 390 px) | Pass (2026-12-10): one no-results message (the duplicate suggestion line is gone), "Pokračovať v nákupe" button to `/collections/all`, no horizontal scroll | `09-no-results-continue-shopping.png` |

Fixed during QA (in this PR):
- `search.terms` is already HTML-escaped by Shopify. Escaping it again showed `&quot;` and re-sent a corrupted `q`. Removed the extra escape in the search page, the header inputs and the scope inputs; the facets "clear" URL now URL-encodes the raw term.
- Card colour swatches on search results linked to `…&_ss=r?variant=…` (two `?`). They now use `&variant=` when the product URL already has a query string.
- German count string had stray spaces (`" jacke "`); now `„jacke“`.
- The no-results state repeated the spelling hint twice (`no_results` already says it in every locale). It now shows the message once plus a "Continue shopping" button (`general.continue_shopping`, already translated). The button has its own class because the load-more script hides and intercepts every `.view-more-button`.
