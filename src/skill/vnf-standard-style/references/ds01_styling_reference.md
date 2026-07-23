# DS01 Visual Identity Reference (v6.0)

## Brand colors

```
NAVY    #21439A   — H1 headings, header bar, cover stripe, info-box border, primary chart color
GOLD    #C5940A   — H1 underline, gold divider on cover, accent (Vietnam highlight)
DARK    #1B2A4A   — H2 headings, Title Line 1 on cover, chart titles
BODY    #2C2C2C   — body text, table data
LIGHT   #4A6FA5   — H3 headings, cover subtitle italic, secondary chart color
GREY    #888888   — notes, footer page numbers, source lines, axis labels
WHITE   #FFFFFF   — cover stripe text, table header text
RED     #CC0000   — CONFIDENTIAL footer, alarm/risk highlights
BG      #F5F5FF   — alternating table row fill
```

## Typography

- **Font family:** Calibri (everywhere; eastAsia + ascii + hAnsi + cs all set)
- **Body:** 12pt regular, BODY color, line spacing 1.42 (340 DXA)
- **H1:** 18pt bold NAVY, gold bottom border (12pt single line, 4pt space), `pageBreakBefore=1`
- **H2:** 14pt bold DARK, before:200 after:80 spacing
- **H3:** 12pt bold LIGHT, before:160 after:60 spacing
- **Bullets:** "• " prefix in BODY 12pt; bold prefix optional; left indent 360 DXA
- **Notes:** 10pt italic GREY
- **Table header:** 12pt bold WHITE on NAVY background, centered horizontally + vertically
- **Table data:** 12pt BODY on alternating BG/WHITE rows, top-aligned
- **Cover Title 1:** 24pt bold DARK
- **Cover Title 2:** 20pt bold NAVY
- **Cover subtitle:** 12pt italic LIGHT
- **Cover version/code:** 11pt GREY
- **CONFIDENTIAL:** 14pt bold RED ALL CAPS
- **Header:** 9pt NAVY, right-aligned, with NAVY bottom border (4pt sz)
- **Footer:** 9pt; left = bold red footer text (default "Confidential", configurable via `footer_text`), right = grey "Page X of Y" with `PAGE`/`NUMPAGES` fields
- **Cover headline (top navy band):** default "VNF Documentation System", configurable via `headline`

## Page layout

- **Page size:** US Letter — portrait 8.5 × 11, landscape 11 × 8.5
- **Cover section:** zero margins all around (full-bleed stripe)
- **Content section:** top/bottom margins 1in; side margins depend on orientation + width level — portrait 1in (6.5in content); landscape wide 1in / wider 0.6in / widest 0.4in (9.0 / 9.8 / 10.2in content)
- **Cover stripe:** 0.5 cm spacer + navy stripe (4 paragraphs: top pad, headline, doc title, bottom pad) + 3800 DXA gap + logo + content
- **Header/footer:** linked-to-previous = false on content section so cover stays clean (unless `preserve_header_footer=True`, which honors an existing file's HF and keeps the link)
- **Tables:** AutoFit-to-Window (preferred width 100% of the text area, autofit layout) and zero table indent so the left border sits flush on the margin; wrap at word boundaries only (no mid-word breaks); `url_cols` truncate long values with a middle ellipsis; navy header repeats on `tableHeader=true`; rows have `cantSplit=true`
- **Info boxes (callouts / takeaway boxes):** span the content width, flush with the margin and data tables (AutoFit-to-Window + zero indent); 6pt left border + 2pt other borders all NAVY; #EEF2FF fill; 11pt bold NAVY title + 11pt DARK body

## Matplotlib rcParams (mandatory for all charts)

```python
import matplotlib.pyplot as plt

NAVY='#21439A'; GOLD='#C5940A'; DARK='#1B2A4A'; BODY='#2C2C2C'
LIGHT='#4A6FA5'; GREY='#888888'; RED='#CC0000'; BG='#F5F5FF'

plt.rcParams.update({
    'font.family': 'DejaVu Sans',
    'font.size': 10,
    'axes.titlesize': 13,
    'axes.titleweight': 'bold',
    'axes.titlecolor': DARK,
    'axes.labelsize': 10,
    'axes.labelcolor': BODY,
    'axes.edgecolor': GREY,
    'axes.linewidth': 0.7,
    'xtick.color': BODY,
    'ytick.color': BODY,
    'grid.color': '#DDDDDD',
    'grid.linewidth': 0.5,
    'legend.fontsize': 9,
    'legend.frameon': False,
    'figure.dpi': 200,
    'savefig.dpi': 200,
    'savefig.bbox': 'tight',
    'savefig.facecolor': 'white',
})
```

## Source line helper

```python
def add_source(ax, text):
    ax.text(0.0, -0.18, text, transform=ax.transAxes, fontsize=8,
            color=GREY, style='italic', ha='left', va='top')
```

## DS01ReportBuilder API surface

The `DS01ReportBuilder` class in `scripts/ds01_helpers.py` is the keystone — never rewrite it. Key methods:

```python
rb = DS01ReportBuilder(output_path, doc_code='SP04', doc_title='...',
                       orientation='portrait', width='wider',
                       headline='VNF Documentation System', footer_text='Confidential', source_path=None)

# Cover page (call once)
rb.add_cover_page(title_line_1, title_line_2, subtitle, version_date,
                  logo_path, doc_code)

# Section break to content section with header/footer (call once after cover)
rb.begin_content_section(preserve_header_footer=False)   # True honors an existing file's HF

# Headings
rb.add_h1('1. Section', page_break_before=True)   # gold-underlined navy
rb.add_h2('1.1 Sub-section')                       # dark, bold
rb.add_h3('1.1.1 Detail')                          # light blue, bold

# Body text
rb.add_para('Justified body paragraph...')         # 12pt body, justified
rb.add_bullet('Bullet text', bold_prefix='Theme')  # • Theme: text
rb.add_note('Italic grey footnote')                 # 10pt italic grey

# Tables (auto-styled: navy centered 12pt header, alternating rows, AutoFit-to-Window)
rb.add_table(['#', 'Nguồn', 'URL'], [['1', 'Báo cáo', 'https://...']],
             col_widths=[0.5, 3.0, 3.0], center_cols=[0], url_cols=[2])

# Info box (6.5 in wide, navy left border, light blue fill)
rb.add_callout_box('Body text...', title='KEY INSIGHT')

# Misc
rb.add_page_break()
pages = rb.estimate_pages()
rb.save()
```

## Cover page renders

The cover follows an exact 11-element layout:

1. 0.5cm spacer
2. Navy stripe (4 paragraphs with NAVY shading) — line 1 = `headline` (default "VNF Documentation System"), line 2 = doc title
3. 3800 DXA vertical gap
4. Logo (centered, 1.56 in width)
5. Title Line 1 — 24pt bold DARK
6. Title Line 2 — 20pt bold NAVY
7. Gold divider line (12pt bottom border on empty paragraph)
8. Subtitle — 12pt italic LIGHT
9. Version & Date — 11pt GREY
10. Document Code — 11pt GREY
11. CONFIDENTIAL — 14pt bold RED ALL CAPS

## Auto Table of Contents

After the build script writes a placeholder TOC table, Phase 8 (`fix_doc_template.py`) replaces it with this Word field XML:

```xml
<w:p>
  <w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr>
  <w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r>
  <w:r><w:instrText xml:space="preserve"> TOC \o "1-3" \h \z \u </w:instrText></w:r>
  <w:r><w:fldChar w:fldCharType="separate"/></w:r>
  <w:r>
    <w:rPr>
      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>
      <w:i/><w:color w:val="888888"/><w:sz w:val="22"/>
    </w:rPr>
    <w:t>Right-click and choose "Update Field" (or press F9) to populate this Table of Contents.</w:t>
  </w:r>
  <w:r><w:fldChar w:fldCharType="end"/></w:r>
</w:p>
```

The fix script also tags H1/H2/H3 paragraphs with `<w:outlineLvl>` based on font size + color, so the TOC field can find them via the `\u` (use outline levels) flag.

---

## Page orientation & width (portrait / landscape; wide / wider / widest) — added v6.2, revised v6.3

`DS01ReportBuilder(output_path, doc_code, doc_title, orientation="portrait", width="wider", headline="VNF Documentation System", footer_text="Confidential", source_path=None)`

- **`orientation="portrait"`** (default / vertical) — 8.5 × 11; content width **6.5in**. Width level does not apply.
- **`orientation="landscape"`** (horizontal) — 11 × 8.5. Aliases `"horizontal"`, `"ngang"`, `"l"`, `"h"`.
  The side (left/right) margin — and therefore the content width — is set by **`width`** (landscape only), as a reduction of the `wide` 1.0in padding:
  - `"wide"` — 1.0in margins → **9.0in** (most side space; 0% reduction).
  - `"wider"` — 0.6in margins → **9.8in** (**default** — 40% less padding).
  - `"widest"` — 0.4in margins → **10.2in** (60% less padding; most usable width).
  Aliases accepted for `width`: wide=`w`/`current`; wider=`medium`/`half`; widest=`max`/`full`/`full-width`.

- **`headline`** — the top navy band text (default "VNF Documentation System"). **`footer_text`** — the bottom-left footer label
  (default "Confidential", rendered bold red in the given casing). Both come from user intake — confirm them before building.

Top and bottom margins stay 1in in all cases. Everything that spans the page adapts to the current content width automatically:

- `self.content_width` — 6.5 / 9.0 / 9.8 / 10.2. `self.side_margin` — the chosen side margin in inches.
- `add_table(...)` normalizes `col_widths` to the content width AND sets AutoFit-to-Window (+ zero indent), so a portrait template
  (widths ~6.5) auto-widens to fill the landscape width and re-flows if margins change. Keep proportions right.
- `add_callout_box(...)` and the footer table span the content width; callouts sit flush with the margin and data tables.
- `add_figure(path, caption, width_in=None)` defaults to `content_width − 0.2in`.

Choose orientation and width from intake; **default portrait**, and for landscape **wider**. Use landscape + a wider level
for wide tables (≥8-column FTO register / differentiation matrix) and Gantt/timeline figures; portrait for prose-heavy reports.

## Honoring an existing file's header/footer — added v6.2

Pass `source_path='existing.docx'` to open that file as the base, then call
`begin_content_section(preserve_header_footer=True)`. The existing header/footer **text** is kept; only DS01 typography
(9pt NAVY header with a navy bottom border; 9pt GREY footer with a navy top border) is applied. The public method
`restyle_existing_header_footer()` does the work and can be called directly. The DS01 cover's navy band is never restyled.
If no genuine header/footer exists to honor, the builder falls back to stamping the standard DS01 header/footer.

## Shared chart styling — `scripts/ds01_charts.py`

Import in every chart generator so figures match the document:

```python
from ds01_charts import (NAVY, GOLD, DARK, BODY, LIGHT, GREY, RED, BG, GREEN, AMBER,
                         apply_rcparams, add_source, label_bubble)
apply_rcparams()                       # DS01 rcParams (DejaVu Sans, 200 DPI, brand colors)
add_source(ax, 'Nguồn: ...')           # italic grey source line — mandatory on every chart
label_bubble(ax, x, y, 'Label', bubble_size_pts=s, offset=(dx, dy))  # legible bubble labels
```

`GREEN`/`AMBER` extend the core palette for status/heatmap/risk visuals (e.g. RED/AMBER/GREEN FTO
zones, probability×impact matrices).

### Process/flow diagrams → Mermaid (`scripts/render_mermaid.py`)

Process, pipeline, and decision-flow diagrams are drawn as **Mermaid** flowcharts — never matplotlib
rectangle boxes. When a source presents a flow as text (an arrow chain like `A → B → C`, an ASCII box
diagram, or a Word text box), rebuild it from the **complete** step list — never drop, merge, or
truncate a step:

```python
from render_mermaid import mermaid_flow, render_mermaid
src = mermaid_flow(['Thu hoạch', 'Rửa', 'Sấy', 'Nghiền', 'Đóng gói'], direction='LR')  # 'TD' for long chains
render_mermaid(src, 'fig_process.png')                 # DS01 navy/gold nodes, grey arrows, DejaVu Sans
rb.add_figure('fig_process.png', 'Hình 2.1 — Quy trình chế biến')
```

`mermaid_flow(steps, direction='LR', decisions=None)` builds the Mermaid source (LR = left→right,
TD = top→down); every step becomes a node and none are dropped. `render_mermaid(src, out_png, scale=3)`
renders via the Mermaid CLI (`mmdc`) and auto-detects a Chromium for Puppeteer, raising with the exact
install command if the CLI or a browser is missing (so a flow never silently falls back to boxes). For
content that is really a *chart* (bars/lines/scatter/bubble/heatmap) shown as text, rebuild it with
matplotlib instead. Always keep a `Hình N —` caption.

## New builder method — `add_figure`

`rb.add_figure(image_path, caption, width_in=None)` inserts a centered image plus a
"Hình N — …" caption (bold navy label + italic grey caption), orientation-aware width. Report
skills should call this rather than re-implementing the caption paragraph.
