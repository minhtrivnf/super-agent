# Orientation & width — portrait (default) vs landscape (wide / wider / widest)

Choose from the user's intake. Default to **portrait** when unspecified; for landscape default to width **wider**.

```python
from ds01_helpers import DS01ReportBuilder

# Vertical / portrait — the default. 8.5x11, content width 6.5in. Width level does not apply.
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='Khung Rà soát Sản phẩm')            # portrait
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...', orientation='portrait')         # explicit

# Horizontal / landscape. 11x8.5. Aliases: horizontal, ngang, l, h.
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...', orientation='landscape')                 # wider (default)
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...', orientation='landscape', width='wide')   # 9.0in content
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...', orientation='landscape', width='wider')  # 9.8in content
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...', orientation='landscape', width='widest') # 10.2in content

# Headline (top navy band) and footer text — confirm from intake; these are the defaults.
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...',
                       headline='VNF Documentation System', footer_text='Confidential')
```

## Landscape width levels (side margin → content width)
| width    | side margin | content width | vs `wide` padding | when to use |
|----------|-------------|---------------|-------------------|-------------|
| `wide`   | 1.0in       | 9.0in         | 0% (most padding) | roomy side padding |
| `wider`  | 0.6in       | 9.8in         | 40% less padding  | **default** |
| `widest` | 0.4in       | 10.2in        | 60% less padding  | use as much space as possible |

Portrait always uses 1.0in side margins (6.5in content); the width level is ignored there.

## When to pick landscape
- Wide tables that are cramped at 6.5in: ≥8-column FTO patent registers, technology differentiation
  matrices, multi-scenario comparisons. Reach for `wider`/`widest` when the table is very wide.
- Wide figures: roadmap Gantts, multi-lane timelines, strategic-group maps.

## What adapts automatically
- Page size + `w:orient`; header bottom-border and footer page-number strip; `rb.content_width`, `rb.side_margin`.
- `add_table` col_widths (a 6.5-sum portrait template widens to fill the landscape width, proportions kept) + AutoFit-to-Window.
- `add_callout_box` and `add_figure` widths.

## Honoring an existing file's header/footer
```python
# Open an existing file as the base and keep its header/footer text — apply DS01 format only.
rb = DS01ReportBuilder(out, doc_code='FW05', doc_title='...', source_path='existing.docx')
rb.begin_content_section(preserve_header_footer=True)
```

## Verify (QA)
```python
from docx import Document; from docx.oxml.ns import qn
d = Document(out); s = d.sections[1]
print(round(s.page_width.inches,1), 'x', round(s.page_height.inches,1),
      s._sectPr.find(qn('w:pgSz')).get(qn('w:orient')),
      'L/R margin', round(s.left_margin.inches,2))
# portrait -> 8.5 x 11.0 None L/R margin 1.0
# landscape wider -> 11.0 x 8.5 landscape L/R margin 0.6
```
