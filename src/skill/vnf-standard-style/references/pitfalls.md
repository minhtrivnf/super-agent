# Pitfalls & Fixes — DS01 FW05 Report Styling

Concise fix-book for this skill. Read before starting.

## 1. Cover content vertically centered via section vAlign — do not fight it
`add_cover_page` puts the navy band in the section header and centers the body content with
`w:vAlign w:val="center"` on the cover section. `begin_content_section` then forces
`w:vAlign w:val="top"` on the body section. Never remove either. If body pages render
vertically centered (huge top/bottom whitespace), the body section inherited the cover's
`vAlign=center` — re-check `begin_content_section` set it back to `top`.

## 2. TOC heading language
`finalize.py` locates the placeholder TOC table by matching the contents heading text. It
auto-tries `Mục lục`, `MỤC LỤC`, `Table of Contents`, `Nội dung`. If the build script used a
different heading, pass it explicitly: `python3 finalize.py <doc> "<heading>"`. The build
script must place the placeholder table **directly** under that H1 (no paragraph between).

## 3. Bubble-label collisions on the TRL landscape (fig_3_2)
When two technologies share the same TRL and strategic-relevance coordinates, their bubbles
stack and labels garble ("AciBarrier film co odine…"). Fix: jitter the coordinates apart and
pass an explicit `offset=(dx,dy)` per point so labels sit clear with a leader line. Always use
`label_bubble()` (dark navy text + white halo) — never raw `ax.text`, which goes invisible on
gold/navy fills or clips when the label is wider than the bubble.

## 4. Fonts: Calibri vs the render box
The docx correctly specifies **Calibri** (DS01 spec; the recipient's Word has it). The build
container usually has no Calibri, so LibreOffice substitutes a metric-compatible face
(Carlito) when you render to PDF for visual QA — that is expected and does not affect the
delivered docx. Charts use **DejaVu Sans**, which fully covers Vietnamese diacritics and the
●◑○★ / µ / ≥≤ symbols.

## 5. ●◑○ matrix glyphs
Keep `●` (mạnh) `◑` (trung bình) `○` (yếu). Word renders them via font fallback if Calibri
lacks a glyph; they display correctly. Center those columns with `center_cols=[...]` in
`add_table`. Abbreviate wide differentiation-matrix headers (e.g. "Không iodine", "Robot",
"Quy mô SX") so 8 columns fit inside 6.5".

## 6. Table widths & AutoFit
`add_table` normalizes col_widths to the content width and sets AutoFit-to-Window, so the table
always fills the text area. Still keep `col_widths` **proportions** right (their sum is flexible). A
too-narrow `#` column stacks multi-digit IDs vertically — give the references `#` column ≥0.5". Header
text is centered (H+V) and 12pt; data is 12pt — don't override these per-cell.

## 7. Markdown / trailing-quote hygiene
Write clean Python string literals for headings and prose — no stray `**bold**` markers and
no trailing `")`. The acceptance gate asserts both are zero; if either fires, fix the build
script source (targeted edits, not a blanket regex pass) and rebuild.

## 8. References come from inside the draft
Use the reference list that already lives in the source report. Never list the source draft
itself as a reference. The references table follows its H1 directly, with no explainer
paragraph.

## 9. Figures are embedded during build, not injected after
This skill embeds each figure inline via `add_figure()` in the build script (simpler and more
robust than anchor-matching). Make sure `generate_charts.py` has run and written the PNGs
before `build_report.py` runs, or `add_picture` will fail on a missing path.

## 10. Orientation, width level & content width
Pass `orientation` (default portrait) and, for landscape, `width` (`wide`/`wider`/`widest`, default
`wider`). The levels reduce the `wide` 1.0in side padding: wide 9.0in / wider 9.8in (−40%) / widest
10.2in (−60%). Do NOT hardcode 6.5/9.0/9.8/10.2in anywhere — read `rb.content_width` (and
`rb.side_margin` if needed). `add_table` normalizes col_widths to the content width, so a portrait
table template auto-widens in landscape; just keep the relative proportions right. `add_figure` picks
`content_width − 0.2in`; override `width_in` only if a specific figure needs it. When rendering to PDF
for QA, confirm the landscape page reports 11×8.5 and the side margin matches the width level.

## 11. Honoring an existing file's header/footer
Use `source_path=` + `begin_content_section(preserve_header_footer=True)` to keep an existing file's
header/footer text and apply DS01 format only. It restyles a section's OWN header/footer (not linked,
has text) and never touches the DS01 cover's navy band. If you added a DS01 cover, don't also expect the
source's header on the cover page — the cover band owns section 0. If nothing exists to honor, it falls
back to the standard DS01 header/footer, so the doc is never left bare.

## 12. Process flows → Mermaid, never boxes, never truncate
Render process/pipeline/decision flows as **Mermaid** via `render_mermaid.py` (`mermaid_flow` +
`render_mermaid`) — never matplotlib rectangle boxes. Build the Mermaid source from the COMPLETE list
of steps and never drop, merge, or truncate a step. `render_mermaid` needs the Mermaid CLI (`mmdc`) and
a Chromium for Puppeteer; it auto-detects the browser and raises with the install command if either is
missing — install it rather than reverting to boxes. For a chart shown as text (bars/lines/scatter),
rebuild with matplotlib. Keep a `Hình N —` caption on every figure.

## 13. Headline & footer come from intake — confirm first
Confirm the report headline (top navy band, default "VNF Documentation System"), footer text (default
"Confidential"), and layout (orientation + width) with the user BEFORE building; pass them as
`headline=` / `footer_text=` / `orientation=` / `width=`. The footer text renders in the casing given
(not force-uppercased), so "Confidential" stays title case. The cover's large red CONFIDENTIAL stamp is
separate from the footer and is unaffected by `footer_text`.

## 14. Table URL columns & word wrapping
Tables wrap at word boundaries only (no mid-word/character breaks). For columns holding URLs or other
long values, pass `url_cols=[i, ...]` so the value is truncated with a middle ellipsis to fit the
column on one line (overflow hidden), keeping the start and tail visible — this stops a long URL from
stacking vertically or widening the column. Give such columns a sensible proportional width; very
narrow url_cols truncate aggressively.
