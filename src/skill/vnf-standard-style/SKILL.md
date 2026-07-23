---
name: vnf-standard-style
description: "The VNF DS01 house style — the single shared engine for producing on-brand Vietnam Food JSC documents. Provides the DS01ReportBuilder (branded cover, navy/gold headings, styled tables, callouts, figure captions, header/footer, auto Word TOC), the DS01 chart styling (palette, rcParams, bubble labels), Mermaid flow rendering, a finalizer, and the Vietnamese citation-workbook writer. Supports portrait (default) or landscape, three landscape width levels (wide/wider/widest), a configurable headline and footer, honoring an existing file's header/footer (apply-format-only), and redrawing text/ASCII charts and processes as real figures — all from user intake. Use whenever building any VNF-branded .docx, or as the shared dependency of vnf-fw05-report (Part 1) and vnf-rd-pathway (Part 2). Trigger on requests to apply VNF/DS01 house style, set report headline/footer, orientation (dọc/ngang, portrait/landscape) or width (wide/wider/widest), preserve an existing header/footer, or standardize VNF document formatting."
---

# VNF DS01 Style — shared house-style engine

This skill owns the VNF DS01 visual identity in one place. The report skills
(`vnf-fw05-report`, `vnf-rd-pathway`) are *content* layers; this is the *style* layer they both
build on. Keeping it separate means the cover, tables, headings, charts, TOC, and citation
workbook stay identical across every VNF deliverable, and a style change is made once here.

## What it provides (scripts/)
- **`ds01_helpers.py`** — `DS01ReportBuilder`, the keystone. NEVER rewrite it; use its public API.
- **`ds01_charts.py`** — DS01 chart palette + `apply_rcparams()` + `add_source()` + `label_bubble()`.
- **`render_mermaid.py`** — `mermaid_flow()` + `render_mermaid()`: DS01-themed Mermaid flow → PNG for process/flow diagrams.
- **`finalize.py`** — outline tagging + real Word TOC field + 4-pass blank-page cleanup (`python3 finalize.py "<doc>"`).
- **`create_citation_excel.py`** / **`build_citations_xlsx.py`** — the Vietnamese-headed citation workbook.
- **`assets/logo-vnf.png`** — the cover logo.

## Confirm intake before building — ALWAYS
Before generating any document, confirm these with the user and wait for their answer (they can adjust any of them in chat):
1. **Report headline** — the text on the top navy band. Default **"VNF Documentation System"**.
2. **Footer text** — the bottom-left footer label. Default **"Confidential"**.
3. **Layout** — orientation (vertical/portrait or horizontal/landscape) and, for landscape, the width level (wide / wider / widest).

State the defaults and ask the user to confirm or change them; only start processing once confirmed. Pass the results as
`headline=`, `footer_text=`, `orientation=`, and `width=` to the builder.

## Page orientation & width — chosen from user intake
```python
from ds01_helpers import DS01ReportBuilder
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...', orientation='portrait')                 # default
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...', orientation='landscape')                # horizontal, wider (default)
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...', orientation='landscape', width='widest')# max usable width
```
- **portrait** (vertical, default): 8.5×11, content width **6.5in**. Width level does not apply.
- **landscape** (horizontal): 11×8.5. Aliases: `horizontal`, `ngang`, `l`, `h`.

**Landscape width levels** (side/left-right margin → content width), set via `width=`. The levels reduce the `wide` 1.0in side padding:
- `wide` — 1.0in margins → **9.0in** (most side space; 0% reduction).
- `wider` — 0.6in margins → **9.8in** (**default** — 40% less padding).
- `widest` — 0.4in margins → **10.2in** (60% less padding; use as much space as possible).

Decide orientation and width from the user's request. If unspecified: **portrait**, and for landscape **wider**. Everything that
spans the page (tables, callouts, footer, figures) adapts to `rb.content_width` automatically — a portrait table template
(col_widths ~6.5) auto-widens to fill 9.8/10.2in with proportions preserved. Use landscape + a wider level for wide tables
(≥8-column FTO/differentiation matrices) and Gantt/timeline figures; portrait for prose-heavy reports.

## Honoring an existing file's header/footer (apply-format-only)
When restyling a file that already carries its own header/footer (e.g. a client letterhead), open it as the base and keep its
header/footer text — apply only DS01 typography + borders to it, don't overwrite:
```python
rb = DS01ReportBuilder(out, doc_code, doc_title, source_path='existing.docx')  # open as base
rb.begin_content_section(preserve_header_footer=True)                          # honor + restyle existing HF
```
The cover's navy band is never touched. If the document has no genuine header/footer to honor, this falls back to building the
standard DS01 header/footer so the doc is never left bare. Omit `preserve_header_footer` (default `False`) to stamp the standard
DS01 header/footer as before.

## Core API (see references/ds01_styling_reference.md for the full surface)
```python
rb = DS01ReportBuilder(out, doc_code, doc_title, orientation='portrait', width='wider',
                       headline='VNF Documentation System', footer_text='Confidential', source_path=None)
rb.add_cover_page(title_line_1, title_line_2, subtitle, version_date, logo_path, doc_code)
rb.begin_content_section(preserve_header_footer=False)   # True = honor existing HF, apply format only
rb.add_h1('1. Section', page_break_before=True); rb.add_h2('1.1 Sub'); rb.add_h3('1.1.1 Detail')
rb.add_para('...'); rb.add_bullet('...', bold_prefix='Theme'); rb.add_note('italic grey note')
rb.add_table(headers, rows, col_widths=[...], center_cols=[...], url_cols=[...])   # 12pt, centered header, AutoFit-to-Window
rb.add_callout_box('...', title='KEY INSIGHT')                       # spans width, flush with margin & tables
rb.add_figure('chart.png', 'Hình 1.1 — caption')                    # width scales with content width
rb.content_width                            # 6.5 portrait / 9.0 / 9.8 / 10.2 landscape
rb.save()
# then:  python3 finalize.py "<out>"        # placeholder TOC table -> real Word TOC field
```
Tables wrap by word (never mid-word); pass `url_cols=[i, ...]` for URL/long-value columns so they're truncated with a middle
ellipsis to fit the column (overflow hidden) instead of stacking or widening the column.

## Redraw text/ASCII "charts" and processes as real figures
If source content is *semantically* a chart or a process/flow but is presented as plain text, an ASCII arrow chain, or a Word
text box (e.g. `Thu hoạch → Rửa → Sấy → Đóng gói`, a bar-like list, a funnel described in prose), do NOT just retype it. Redraw
it as a real DS01 figure so it reads as a diagram in the house palette:
- **Processes/flows/pipelines/decision trees**: render a **Mermaid** flowchart via `render_mermaid.py` — never matplotlib
  rectangle boxes. Build the Mermaid source from the **complete** list of steps; **never drop, merge, or truncate a step**.
- **Charts** (bars/lines/scatter/bubble/heatmap): rebuild with matplotlib after `apply_rcparams()`, add the italic grey source line.
Then embed with `rb.add_figure(...)`.
```python
from render_mermaid import mermaid_flow, render_mermaid
src = mermaid_flow(['Thu hoạch','Rửa','Sấy','Nghiền','Đóng gói'], direction='LR')   # 'TD' for long chains
render_mermaid(src, 'fig_process.png')          # DS01-themed navy/gold nodes, grey arrows
rb.add_figure('fig_process.png', 'Hình 2.1 — Quy trình chế biến')
```
Requires the Mermaid CLI (`npm i -g @mermaid-js/mermaid-cli`) + a Chromium for Puppeteer; `render_mermaid` auto-detects the
browser and raises with the exact install command if it's missing (so a flow never silently degrades to boxes).

## Build recipe (any VNF document)
0. **Confirm intake first** (headline, footer text, orientation + width) — see "Confirm intake before building".
1. `rb = DS01ReportBuilder(out, doc_code, doc_title, orientation=<intake, default portrait>, width=<landscape only: wide/wider/widest, default wider>, headline=<confirmed>, footer_text=<confirmed>, source_path=<existing file or None>)`.
2. `add_cover_page(...)` then `begin_content_section(preserve_header_footer=<True to honor an existing file's HF>)`.
3. Add an H1 named your TOC heading (e.g. `Mục lục` / `Table of Contents`) followed immediately by a
   placeholder TOC table; `finalize.py` swaps it for a real Word TOC field.
4. Build the body with the heading/table/callout/figure methods. Keep `col_widths` proportions right; pass `url_cols` for URL columns.
5. Charts: `from ds01_charts import ...; apply_rcparams()`; one `add_source(ax, ...)` per chart;
   `label_bubble()` for any bubble labels; save PNG at 200 DPI; embed with `rb.add_figure(...)`.
   Process flows: `render_mermaid.py` (all steps, no truncation), then `rb.add_figure(...)`.
6. `rb.save()` → `python3 finalize.py "<out>"`. Tell the user to press **F9** in Word to populate the TOC.

## Hard rules
- Never rewrite `ds01_helpers.py`.
- Always confirm headline, footer text, and layout (orientation + width) with the user before building.
- Never use stock matplotlib — always `apply_rcparams()` + the DS01 palette; italic grey source line on every chart.
- Default to **portrait**; only use landscape when the user asks for horizontal/wide layout. In landscape default to width **wider**; use **widest** when the user wants maximum usable width.
- Don't hardcode content width (6.5 / 9.0 / 9.8 / 10.2) — read `rb.content_width`.
- Render process/flow diagrams as **Mermaid** (`render_mermaid.py`), never as rectangle boxes, and **never truncate or drop a step**.
- For charts shown as text/ASCII, rebuild them with matplotlib rather than retyping as text.
- Table URL/long-value columns: pass `url_cols` so they're truncated to fit (overflow hidden); cells wrap by word, never mid-word.
- Placeholder TOC table must sit directly under the TOC H1 (no paragraph between) so finalize can find it.
- Cover section is vAlign=center, body is vAlign=top — the builder sets both; don't override.

## Used by
- `vnf-fw05-report` — Part 1 product-scanning report (Mục 1–4).
- `vnf-rd-pathway` — Part 2 / Section 5 R&D-pathway report (5.0–5.9).
Both should load this skill and import `ds01_helpers` / `ds01_charts` from it rather than carrying
their own copies, so the house style has a single source of truth.

## Requirements
Cowork with code execution: `python-docx`, `openpyxl`, `matplotlib`, and (for QA) LibreOffice + Poppler.
For Mermaid process flows: the Mermaid CLI (`npm i -g @mermaid-js/mermaid-cli`) plus a Chromium/Chrome for Puppeteer
(`npx puppeteer browsers install chrome-headless-shell`, or set `PUPPETEER_EXECUTABLE_PATH`).
