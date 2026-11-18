# Apply a grid to similar tables

**Status:** Accepted (2026-11-15). Behavior for this feature is specified here. The overall design points to this document.

**Relates to:** [OVERALL_DESIGN.md](./OVERALL_DESIGN.md) §4 (view space), §5 (grid model), §6.2 (row clustering), §6.10 (undo), §8 (project file).

---

## 1. Goal

After the user builds and edits one table grid, they mark a prefix of its table rows as the header and then apply that grid to similar tables on other pages. The prefix starts at row 0 and is a run of consecutive rows. It can be several rows, one row, or empty. Each accepted match becomes an ordinary `Grid`: same column x positions as the source, horizontal lines taken from the matched page rows, removed segments copied by the rules in §13. A similar table can start at two consecutive matching data rows when both clears the range-start cosine gate (§10), even when the source has a header; a single matching data row does not start a table. A header on a new table is recognized only when every header row appears, in that same order (§10). Existing edit, undo, save, and export behavior applies to the new grids without change.

The search compares **page rows**, not whole tables. A page row is one band of text across the full page width. A table row in a grid may cover one page row or several.

---

## 2. Terms

| Term               | Meaning                                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Page row           | One cluster of text items on a page. Membership is by vertical anchor. The row’s rectangle runs from the left edge of the page to the right edge, and vertically covers the text in the cluster. |
| Table row          | One span of a grid: the band between `rowBoundaries[r]` and `rowBoundaries[r + 1]`. Row 0 is the top row.                                                                                        |
| Source grid        | The grid the user applies from.                                                                                                                                                                  |
| Exemplar           | A page row whose anchor lies in a categorized table row of the source grid, together with that table-row index and its place among the page rows of that table row.                              |
| Match              | A window of page rows whose joined vector wins highest cosine against a source table row (§9) and clears that row’s cutoff (`0.85` header, `0.6` data).                                          |
| Unmatched page row | A page row that is not a match, including a row with no text in the encoding.                                                                                                                    |

Categories in this version are `header` and `data`. A row may carry more than one category later; storage is a list per table row (§4).

---

## 3. User-facing behavior

The selected grid gains two controls:

1. **Header handle** — a short horizontal handle drawn on the grid, on the boundary under the header prefix. Dragging it snaps to a row boundary. Every table row above the handle is `header`. The handle on the top border marks no header. The handle on the boundary under row `k - 1` marks rows `0 .. k - 1`. Default position is the boundary under row 0, so the first row is the header. Rows below the handle are `data`. The header always starts at the top of the table, and it is always a consecutive prefix, because only rows above the handle are included.
2. **Apply grid to similar tables** — a button on the grid panel. It runs the search below. The button label is that sentence.

The operation considers every page whose **view width** equals the source page’s view width, including the source page. View width is the displayed page width after `effectiveRotate` (§4.1 of the overall design). A portrait page and a landscape page are not compared. Pages of a different width are ignored.

Results:

- Each accepted table is a new grid on the page where it was found.
- A candidate whose bounding box overlaps an existing grid, or a new grid already accepted in this run, is discarded. Overlap means positive area. Edge contact is not overlap. This is a box test, so a grid already drawn on the right of a page does not block a new grid on the left of the same vertical band.
- The source grid itself is an existing grid. The table detected on top of it overlaps that box and is discarded.
- Grids that were not overlapped are left unchanged.
- If the run adds at least one grid, that is one undo step. Adding nothing does not push undo.
- Releasing the header handle is its own undo step.

Column lines of a new grid are the source grid’s `colBoundaries`, copied as numbers. The feature does not search for a horizontal shift. A similar table that sits at a different x will still receive the source column positions when its page rows match.

---

## 4. Data model

Add one field to `Grid`:

```ts
rowCategories: string[][];
```

`rowCategories.length` equals the number of table rows (`rowBoundaries.length - 1`). `rowCategories[r]` is the list of categories for table row `r`. This version stores one entry, `"header"` or `"data"`. Every table row has one of those two.

The header is a prefix. For some `H`, with `0 ≤ H ≤ row count`, rows `0 .. H - 1` are `["header"]` and every later row of a grid the user built is `["data"]`. No header row appears below a data row. `H = 0` means the table has no header.

Defaults:

- A grid the user creates, and a grid loaded from a project that has no `rowCategories`, receives `[["header"], ["data"], ["data"], …]` (`H = 1`).
- The header handle writes that prefix. Rows from `H` downward become `["data"]`.

Remap when the user edits the source grid. The result stays a prefix:

| Edit                              | Categories                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Split table row `s` with `s < H`  | Both rows created from the split are `["header"]`. `H` increases by 1. Later rows stay with their categories. |
| Split table row `s` with `s ≥ H`  | The upper row keeps `rowCategories[s]`. The new lower row is `["data"]`. `H` is unchanged.                    |
| Remove table row `s` with `s < H` | Drop `rowCategories[s]`. `H` decreases by 1. Do not mark a data row as header to replace it.                  |
| Remove table row `s` with `s ≥ H` | Drop `rowCategories[s]`. `H` is unchanged.                                                                    |
| Other geometry edits              | Categories stay with the same row index.                                                                      |

A new grid produced by apply gets one list per table row it built:

| How the new table row was built | `rowCategories` entry        |
| ------------------------------- | ---------------------------- |
| Matched to source row `s`       | a copy of `rowCategories[s]` |
| Unmatched page row              | `["data"]`                   |

The header groups are a prefix of the new grid only when the range began with a header block. Then `H` on the new grid equals the source `H`. A range that began on two consecutive high-confidence data rows (no header block) has no header row. Unmatched rows occur only below a header prefix, or anywhere below the first row when the range has no header.

The project file stays version 1. `rowCategories` is optional on load. Missing means the default above. Save always writes it.

Exemplars come from every table row. A page row whose anchor lies outside the source grid is unlabeled and is not an exemplar.

---

## 5. Text runs

Encoding needs characters and an x position. pdf.js returns a run (a string plus one box), not a glyph outline.

`pdf` loads, for each page, the same runs it already uses for suggestion, and keeps the string:

```ts
type TextRun = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  text: string;
};
```

Boxes are axis-aligned in view space, as today. The string is the run’s extracted text. Runs that suggestion already drops (empty box, whitespace-only string) stay dropped.

Inside a run, character `i` of `text.length` occupies an equal slice of `[xMin, xMax]`:

```text
sliceStart(i) = xMin + (i / n) * (xMax - xMin)
sliceEnd(i)   = xMin + ((i + 1) / n) * (xMax - xMin)
```

This is an estimate. A proportional font is wider for some characters than others inside the same run. Vertical writing is the same estimate along x of the axis-aligned box.

Classification of a character:

| Character                | Spatial bit | Letter bit | Non-letter bit |
| ------------------------ | ----------- | ---------- | -------------- |
| Unicode letter (`\p{L}`) | 1           | 1          | 0              |
| Any other non-whitespace | 1           | 0          | 1              |
| Whitespace               | 0           | 0          | 0              |

---

## 6. Page rows

On one page, cluster `TextRun` boxes with the same anchor rule as `suggestGridFromText` (§6.2). Both call one shared helper in `core`:

- Anchor y is the vertical center `(yMin + yMax) / 2`.
- Sort by anchor y, then by `xMin`.
- Tolerance is `max(2 pt, 0.35 × median item height)` of the runs on that page.
- A run joins the current cluster when its anchor is within the tolerance of the **first** run in that cluster. Otherwise it starts a new cluster.

Suggestion then merges those clusters for the minimum gap and places grid lines. Page rows do not. Do not move the cluster edges out to the page border.

The page-row rectangle is:

```text
xMin = 0
xMax = viewWidth
yMin = minimum yMin of runs in the cluster
yMax = maximum yMax of runs in the cluster
```

A run belongs to the row when its anchor was clustered into it, including when the run’s box crosses the neighbor row’s box.

Page rows are ordered top to bottom (increasing y).

---

## 7. Encoding a page row

Bin width `w` is the median character width on the **source page**: for each run with `n = text.length ≥ 1` and positive width, take `(xMax - xMin) / n`, then take the median. Every searched page uses this same `w`. Combined with equal view width, every vector has the same length.

If the source page has no such run, apply adds no grids.

Bin `i` covers `[i * w, min((i + 1) * w, viewWidth))`. The bin count is `ceil(viewWidth / w)`.

Three bit vectors of that length are concatenated in this order:

1. **Spatial.** 1 when any non-whitespace character overlaps the bin.
2. **Letters.** 1 when any Unicode letter overlaps the bin.
3. **Non-letters.** 1 when any non-whitespace non-letter overlaps the bin.

A bin that contains both a letter and a digit or punctuation mark has 1 in all three vectors. A bin with no non-whitespace character, including a gap between words, is 0 in all three. Overlap of a character slice with a bin sets the bit; the slice does not need to cover the bin.

The encoding uses every run in the page row, across the full page width. Text beside the table in the same band is part of the vector. Margin page numbers in that band are part of the vector too.

---

## 8. Exemplars

On the source page, assign each page row to a table row by its anchor:

- Table row `r` except the last contains anchors in `[rowBoundaries[r], rowBoundaries[r + 1])`.
- The last table row also contains an anchor equal to the bottom border.

Page rows of one table row are ordered top to bottom. Exemplar `k` of table row `r` stores:

- the page-row vector
- `tableRowIndex = r`
- `indexWithinRow = k`

`indexWithinRow` is the order used when the exemplars are joined (§9). A table row with no page row produces no exemplar. Apply does not invent a blank row in new grids for it.

A zero vector (no non-whitespace character fell in any bin) is not used as an exemplar. It does not count toward `N(s)` and it is left out of the joined vector.

---

## 9. Recognizing a source row

Let `SIMILAR_HEADER_ROW_COSINE_THRESHOLD = 0.85` and `SIMILAR_DATA_ROW_COSINE_THRESHOLD = 0.6`. Let `H` be the source header prefix length (§4). Source table row `s` is a **header** row when `s < H` and a **data** row otherwise. Let `N(s)` be the number of exemplars of source table row `s` after zero vectors are dropped.

The vector of source row `s` is the concatenation of its exemplar vectors, top to bottom. A window of `N(s)` page rows has the same shape: the concatenation of those page-row vectors, top to bottom. Cosine similarity is the ordinary dot product of the two joined vectors divided by the product of their Euclidean norms. A window whose joined vector is zero does not match.

Header rows and data rows use the same scan; only the acceptance cutoff differs. Longer rows run first, so a row with more exemplars claims its page rows before a shorter row can.

Mark every page row as free. For each length `N` from the largest `N(s)` down to 1:

1. Let `S` be the source rows with `N(s) = N`.
2. Start a window at the first page row.
3. If the window would run past the last page row, this length is done.
4. If any page row in the window is already taken, move the window down by one page row and repeat from 3.
5. Score the window against every row in `S`. The winner is the highest cosine. Ties go to the smaller `tableRowIndex`.
6. If that cosine clears the winner’s cutoff — `≥ 0.85` when `s < H`, `≥ 0.6` otherwise — the window recognizes that source row. Those page rows are taken. Move the window down by `N` and repeat from 3.
7. Otherwise move the window down by one page row and repeat from 3.

A hit consumes that window even when the next page row would have scored higher. A shorter length then sees only the page rows the longer lengths left free. Each recognized span records the winning cosine for §10. The new table row copies `rowCategories[s]` from the source row it matched. An unmatched page row has no source row, so its category is `data` (§4).

---

## 10. Table ranges

Search each same-width page independently, top to bottom. A **range** is a contiguous sequence of page rows that becomes one candidate table.

Let `H` be the source header prefix length.

Constants: unmatched gap at most `2` page rows (`MAX_UNMATCHED_PAGE_ROWS = 2`) inside an open range. Without a header block, `MIN_DATA_ROWS_TO_START_RANGE = 2` abutting recognized data spans must each have match cosine at least `DATA_RANGE_START_COSINE_THRESHOLD` (`0.85` initially). Recognition may accept data rows at a lower cutoff (§9); range opening uses the separate range-start constant. Only the qualifying pair seeds the range (earlier low-confidence data spans in the buffer are not included).

**Recognized spans** come from §9. Each span is `N(s)` consecutive page rows labeled with one source row `s`. Spans do not overlap.

**Header block.** Used when `H ≥ 1`. A header block is a run of recognized spans for source rows `0, 1, …, H - 1` in that order. The page rows of one span begin immediately after the previous span: no free page row and no other span between them. The spans cannot skip a header row or swap two header rows. A header row with `N(s) = 0` has no joined vector, so no header block can be formed. A run that matches row 0 and then row 2, skipping row 1, is not a header block.

**When `H ≥ 1`.** A range can start in either of two ways. A header block starts a range on its own and ends any range already open: the open range closes at its last recognized row, trailing unmatched rows are discarded, and the header block is the start of the next range. Without a header block, two consecutive recognized data rows (source row `≥ H`) whose match cosine is at least `DATA_RANGE_START_COSINE_THRESHOLD` start a range. Each counted data row is one recognized span; the two starter spans must abut on the page. A lone recognized data row does not start a range. Two abutting data spans that recognized only at the §9 data cutoff but below the range-start cosine do not open a range. An unmatched page row while no range is open clears any partial data run. Scan from the top of the page.

- After a range has started, extend it through recognized data rows, including a single recognized data row. A page row that recognizes no data row is unmatched.
- The range ends immediately before the next header block.
- A page row that would match a header row, but is not inside a completed header block, does not count as a data row. It counts as unmatched for the gap rule.
- Page rows that recognize neither a data row nor a header block are not a table.

**When `H = 0`.** There is no header block. Every source row is a data row. A range starts when two abutting recognized data spans both meet `DATA_RANGE_START_COSINE_THRESHOLD` and extends through later recognized data rows. One recognized data row does not start a range. Two abutting spans below the range-start cosine do not start a range even when they recognized at §9’s data cutoff. An unmatched page row while no range is open clears any partial data run.

**Data gap, for both values of `H`.** While extending a range, an unmatched page row goes to a pending list. A pending list of length ≤ 2 is kept when the next page rows recognize a data row. A third unmatched page row closes the range at the last recognized row and discards the pending rows. The same close-and-discard happens for unmatched rows still pending after the last page row. A closed range starts and ends on a recognized row.

---

## 11. Page rows to table rows

Inside one range, each recognized run is already exactly `N(s)` consecutive page rows for one source row `s`. That run becomes one new table row matched to `s`. An unmatched page row kept inside the range becomes its own table row, with category `data` and no source row.

Consequences:

- A source table row with one exemplar produces one new table row per page row whose vector matches that exemplar.
- A source table row with `N` exemplars becomes a new table row only when a window of `N` page rows matches its joined vector. A window of `N - 1` is scored only against source rows that have `N - 1` exemplars. It does not fill out the longer row.
- Page rows already taken by a longer row stay taken. A shorter row does not match inside them.
- An unmatched page row kept inside the range becomes its own table row.

---

## 12. Boundaries of the new grid

`colBoundaries` is a copy of the source `colBoundaries`.

Horizontal lines use the text of the new table rows. For a table row, text top is the minimum page-row `yMin` in it, and text bottom is the maximum page-row `yMax`.

**Outer borders** sit on the text of the first and last new table row:

```text
new.rowBoundaries[0]    = (text top of new row 0)
new.rowBoundaries[last] = (text bottom of new last row)
```

The source grid’s own top and bottom insets are not copied.

**Internal line above new table row `i` (`i ≥ 1`)** sits at the midpoint between the text bottom of row `i - 1` and the text top of row `i`. The source line’s distance from that midpoint is not copied.

There is no internal line between page rows that were folded into one table row.

**Repair.** Clamp the outer borders into `[0, viewHeight]`. A grid with `R` table rows has `R` gaps between its horizontal lines, and each gap must be at least `MIN_BOUNDARY_GAP_PT` (4 pt). That needs an outer span of at least `R * 4` pt, measured from the top border to the bottom border. If the span is shorter than that, the internal lines cannot all fit, so discard the candidate. Otherwise place each internal line at its midpoint, then clamp it between its neighbors so every gap is at least 4 pt, moving it as little as possible and keeping the lines in order.

---

## 13. Removed segments

Column indexes are the same as the source, because the column boundaries were copied.

**Vertical.** A vertical segment belongs to one table row (`rowIndex` is the row span). For a new table row matched to source row `s`, copy each removed vertical segment with `rowIndex === s`. The copy uses the new row index and the same `columnIndex`. An unmatched new table row copies none.

**Horizontal.** A horizontal segment lies on the boundary between new row `i` and new row `i + 1`. Remove it at column `c` only when both rows match a source row and both of the following hold:

- The upper row matches source row `p`, and the source has a removed horizontal segment below that row: `rowIndex === p + 1` and `columnIndex === c`.
- The lower row matches source row `q`, and the source has a removed horizontal segment above that row: `rowIndex === q` and `columnIndex === c`.

`p` and `q` do not have to be neighbors. The new segment is removed whenever both conditions hold, including when `p` and `q` are the same row or are several source rows apart. When `q === p + 1`, the two conditions name one source segment. That is a common case, not a requirement.

When both new rows match the same source row `s`, the line between them is removed only if source row `s` has both the segment above it and the segment below it removed at column `c`. A header cell that merges down into the first body row removes only the line above that body row. Further new rows that match that same body row keep the lines between them.

An unmatched row on either side keeps the segment. The outer top and bottom borders have only one adjacent row, so this rule does not remove them.

---

## 14. Which candidates are kept

Build every candidate’s box from its outer boundaries (after repair). Walk pages in order, and candidates on a page top to bottom. Accept a candidate when its box has no positive-area overlap with any grid already on that page or any candidate already accepted in this run. Discard the others. Give each accepted grid a new id.

Detection uses full-width page rows, so two tables side by side share page rows and produce one candidate, at the source column x. The box test does not split that candidate. It only decides whether a candidate at the source x is blocked by a grid that actually covers that box.

---

## 15. Modules

The search pipeline is a subfolder of `core`, `src/core/similarTables/`. It is pure grid logic, so it stays under the same rule as the rest of `core`: no pdf.js, no pdf-lib, and no React. It is not a set of loose files next to `createGrid.ts`, and it is not a new top-level module.

`core/index.ts` exports one operation. The steps inside the subfolder are separate files, each with its tests: page rows, encoding, matching and ranges, folding page rows into table rows, boundaries, removed segments, and the entry that rejects overlapping boxes and returns the new grids. Callers in `ui` use the exported operation only.

`rowCategories` on `Grid`, and the split and remove remaps in §4, stay in the existing core edit files. Those edits run whether or not the user applies a grid. The anchor-clustering helper used by both `suggestGridFromText` and this pipeline also stays in `core`, outside the subfolder, so suggestion does not import the feature.

| Module               | Does                                                                                                                                          | Does not                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `pdf`                | Load `TextRun`s in view space, including the string.                                                                                          | Cluster rows, score similarity, or create grids.                                           |
| `core/similarTables` | Encode page rows, match, build ranges, build grids, reject overlaps. Pure functions of runs, the source grid, view sizes, and existing grids. | Import pdf.js, pdf-lib, or React. Own `rowCategories` remaps or the shared cluster helper. |
| `ui`                 | Header handle, apply button, load runs for same-width pages, one history step.                                                                | Reimplement the match.                                                                     |

The text cache keeps runs (box plus string) per page and effective rotation. Apply loads runs for same-width pages that are not cached yet.

---

## 16. Worked example

Source table rows, with `H = 1`:

| Table row | Categories | Page rows (top to bottom) | Removals                                                                          |
| --------- | ---------- | ------------------------- | --------------------------------------------------------------------------------- |
| 0         | header     | `H`                       | none                                                                              |
| 1         | data       | `D`                       | none                                                                              |
| 2         | data       | `P0`, `P1`                | vertical line on this row at column 1; horizontal line above this row at column 0 |

A later page produces one range: `H'`, `D'`, `P0'`, `P1'`, `U` (unmatched), `D''`.

`H'` matches `H`. `D'` matches `D`. Source row 1 has one exemplar, so `D''` is a separate table row. Source row 2 has two exemplars, so the window `P0'`, `P1'` is joined and compared with that row’s joined vector. `U` is its own row.

New table rows:

| New row | Contents     | Source row | Categories |
| ------- | ------------ | ---------- | ---------- |
| 0       | `H'`         | 0          | header     |
| 1       | `D'`         | 1          | data       |
| 2       | `P0'`, `P1'` | 2          | data       |
| 3       | `U`          | none       | data       |
| 4       | `D''`        | 1          | data       |

Lines: no line between `P0'` and `P1'`. Each internal line sits at the midpoint between the text of the row above it and the text of the row below it.

Removals on the new grid:

- Vertical line at column 1 on new row 2 only.
- Horizontal line at column 0 on the boundary above new row 2. New row 1 matches source row 1, which has a removed segment below it at column 0. New row 2 matches source row 2, which has a removed segment above it at column 0.
- No removal on the boundary above `U` or above `D''`: `U` has no source row. No removal above `D'`: source row 0 has no segment removed below it, and source row 1 has no segment removed above it.
- No removal of the outer top or bottom border.

---

## 17. Limitations

- No text layer, or a source page with no usable character width: apply adds no grids.
- Page rows span the full width. A second table beside the source changes the vector. Apply will not place columns at a new x.
- Equal slices inside a pdf.js run mis-place wide and narrow glyphs. The threshold has to absorb that.
- Every table row on a generated grid is `header` or `data`. An unmatched page row kept in the range is `data`, so a later apply from that grid uses it as a data exemplar. It still has no source row, so it copies no removed segments (§13).
- When `H ≥ 1`, a header on a new table is the full prefix in order. A body that repeats without that prefix is still a table when two abutting data rows both match at or above `DATA_RANGE_START_COSINE_THRESHOLD`. A single matching data row does not start a table; two at only the §9 data cutoff do not either. A partial header does not start a table and does not count as a data row. A marked header row with no page row forms no header block.
- When `H = 0`, a table needs two abutting data spans at or above `DATA_RANGE_START_COSINE_THRESHOLD` to start. Stacked tables also separate where more than two consecutive page rows are unmatched inside an open range, or where an unmatched page row breaks a would-be starter pair before the range opens.
- A source row with `N` exemplars is recognized only when a window of `N` joined page rows clears the threshold against that row’s joined vector. A similar cell with fewer or more wrapped lines is scored against source rows of that other length. Longer rows claim their page rows before shorter rows run.
- Candidates that overlap an existing grid are dropped as a whole. A partial overlap drops the whole new table.

---

## 18. Tests

Unit tests live next to `src/core/similarTables/`, with synthetic runs and no pdf.js. Category remaps on split and remove stay with the existing core edit tests: splitting a header row grows the prefix by one, splitting a data row leaves `H` unchanged, and removing a header row shrinks the prefix without marking a data row as header.

- Clustering uses anchors, full-page x, and does not merge for the minimum gap.
- Bins: letters, digits, mixed bins, spaces, concatenation order, equal length on equal page width.
- Tie break among source rows of the same length picks the higher cosine, then the smaller `tableRowIndex`. A zero joined vector does not match.
- Range, `H ≥ 1`: a header block is recognized spans for source rows `0 .. H - 1` in order with nothing between them. Skipping or swapping a header row does not start a block. Two abutting data spans at or above `DATA_RANGE_START_COSINE_THRESHOLD` start a range with no header; one does not; two below that cosine do not. Data rows extend an open range. The next full header block closes the open range and starts a new one. A partial header does not start a range and does not count as data. A header row with no exemplar forms no block.
- Range, `H = 0`: two abutting data spans at or above `DATA_RANGE_START_COSINE_THRESHOLD` open a range; one does not; two below that cosine do not. Gap of 2 stays inside an open range; gap of 3 splits; a trailing gap is dropped; a lone data row after a close does not open another range.
- Recognition: lengths run from the largest `N` down to 1. A hit moves the window by `N`. A miss moves it by one page row. A shorter length does not reuse page rows a longer length took. Joined vectors follow top-to-bottom exemplar order. Header rows need cosine `≥ 0.85`; data rows need `≥ 0.6`. The highest cosine wins before the cutoff is applied; a header below `0.85` does not defer to a qualifying data row. An unmatched page row kept in the range is its own table row.
- Outer borders on first and last row text (clamped to the page), midpoint internal lines, and minimum-gap rejection.
- Vertical copies follow the source row. A horizontal segment at column `c` is removed when the upper new row matches a source row with that segment removed below it and the lower new row matches a source row with that segment removed above it. Those source rows need not be neighbors. Two new rows that match one source row keep the line between them unless that source row has both its upper and lower segments removed there. Outer horizontal borders stay. An unmatched row on either side keeps the segment.
- A candidate overlapping an existing grid is dropped; a candidate beside it, sharing the y band, is kept.
- A page with a different view width produces no candidate.

UI: the header handle defaults to the boundary under the first row. Dragging it to include two leading rows marks that prefix, and dragging it to the top border clears the header. One apply is covered by an integration or end-to-end test on a fixture with two same-width pages and one repeated table. That test checks that the source grid is not duplicated and that the second page gains a grid at the source column x.

---

## 19. Implementation steps

Each step below gets its own detailed plan later. A step lands with the tests that cover it. Later steps may assume the earlier ones are in place.

| #   | Step                           | Delivers                                                                                                                                                                                                                                                                                       |
| --- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Row categories                 | `rowCategories` on `Grid` (§4). Default prefix `H = 1` for a new grid and for a project file that omits the field. Split and remove keep the header prefix. Save writes the field. No search and no new UI.                                                                                    |
| 2   | Text runs                      | `pdf` loads a `TextRun` (view-space box plus string) per run (§5). The text cache stores runs, keyed as it is today by page and effective rotation. Suggestion keeps using boxes only.                                                                                                         |
| 3   | Page rows                      | Shared anchor-clustering helper in `core`, used by `suggestGridFromText` and by this feature (§6). Page-row rectangles span the full page width and are not merged for the minimum gap. Synthetic runs only.                                                                                   |
| 4   | Row vectors                    | Bin width from the source page, three concatenated masks, character classes (§7).                                                                                                                                                                                                              |
| 5   | Recognition                    | Exemplars from categorized table rows (§8). Joined row vectors, longest length first, sliding window, winner cosine then header (`0.85`) or data (`0.6`) cutoff, tie break by cosine then upper source row (§9).                                                                               |
| 6   | Table ranges                   | Header blocks in order. A range may start on two abutting data spans at `DATA_RANGE_START_COSINE_THRESHOLD` when `H ≥ 1`. Gap of at most two unmatched page rows inside an open range. `H = 0` uses the same pair rule (§10).                                                                  |
| 7   | New grid geometry              | One table row per recognized run (§11). Column x copied from the source. Internal lines at midpoints. Outer borders on first and last row text. Discard a candidate whose outer span is shorter than `R * MIN_BOUNDARY_GAP_PT` (§12). Removed segments (§13). Categories on the new rows (§4). |
| 8   | Apply operation                | `src/core/similarTables/` assembled behind one export from `core/index.ts` (§15). Same view width only. Drop a candidate whose box overlaps an existing grid or a candidate already accepted in the run (§14). New grid ids.                                                                   |
| 9   | Header handle and apply button | Handle on the selected grid, snapping to a row boundary (§3). Apply button. Load runs for same-width pages. Releasing the handle is one undo step. A run that adds grids is one undo step.                                                                                                     |
| 10  | Fixture                        | Two same-width pages and one repeated table (§18). The source grid is not duplicated. The second page gains a grid at the source column x.                                                                                                                                                     |

**Order:** 1 before 7 and 9. 2 before 9. 3 before 4. 4 before 5. 5 before 6. 6 before 7. 7 before 8. 8 and 1 before 9. 9 before 10. Steps 3 through 8 are tested with synthetic runs and do not import pdf.js.
