/**
 * DS01-compliant ReportBuilder for VNF Strategy Framework documents.
 * TypeScript port of ds01_helpers.py — uses the `docx` npm package.
 *
 * API is intentionally close to the Python original so call-sites can be
 * translated with minimal changes. Build-up is lazy: add_* methods collect
 * elements; save() assembles and writes the docx.
 */
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, Header, Footer, AlignmentType, VerticalAlign, PageOrientation, SectionType, BorderStyle, WidthType, TableLayoutType, LineRuleType, PageNumber, convertInchesToTwip, ShadingType, } from "docx";
import * as fs from "node:fs";
import { NAVY_HEX, GOLD_HEX, DARK_HEX, BODY_HEX, LIGHT_HEX, GREY_HEX, WHITE_HEX, RED_HEX, TABLE_ALT_HEX, INFO_BOX_BG_HEX, BORDER_GREY_HEX, FONT_NAME, DEFAULT_HEADLINE, DEFAULT_FOOTER_TEXT, LANDSCAPE_SIDE_MARGIN, normalizeWidthLevel, } from "./ds01_constants.js";
// ---- Twip helpers ----
const IN = convertInchesToTwip;
const PT = (pt) => pt * 20; // half-points * 2 = twentieths of a point
function makeBorderDef(color, sz, style = BorderStyle.SINGLE) {
    return { color, size: sz, style };
}
function textRun(text, opts = {}) {
    return new TextRun({
        text,
        size: PT(opts.size ?? 12),
        bold: opts.bold ?? false,
        italics: opts.italic ?? false,
        color: opts.color ?? BODY_HEX,
        font: { name: opts.font ?? FONT_NAME, eastAsia: opts.font ?? FONT_NAME },
        allCaps: opts.allCaps ?? false,
    });
}
function spacingProps(before = 0, after = 120, line = 340, lineRule = LineRuleType.AUTO) {
    return { before, after, line, lineRule };
}
function truncateToWidth(text, widthIn, sizePt = 12) {
    const usable = Math.max(0.2, widthIn - 0.17);
    const charW = 0.132 * (sizePt / 12.0);
    const maxChars = Math.max(6, Math.floor(usable / charW));
    if (text.length <= maxChars)
        return text;
    const head = Math.floor(((maxChars - 1) * 3) / 5);
    const tail = maxChars - 1 - head;
    return text.slice(0, head) + "…" + (tail ? text.slice(-tail) : "");
}
function noBreak(text) {
    const joiner = "⁠";
    return [...text].map(ch => "/.-_:?&=;…".includes(ch) ? ch + joiner : ch).join("");
}
export class DS01ReportBuilder {
    constructor(opts) {
        this._figureCount = 0;
        // Accumulated content — assembled on save()
        this._coverElements = null;
        this._sections = [];
        this._currentSection = null;
        this.outputPath = opts.outputPath;
        this.docCode = opts.docCode ?? "SP02";
        this.docTitle = opts.docTitle ?? "Document Title";
        this.headline = opts.headline ?? DEFAULT_HEADLINE;
        this.footerText = opts.footerText ?? DEFAULT_FOOTER_TEXT;
        this.widthLevel = normalizeWidthLevel(opts.width);
        const o = (opts.orientation ?? "portrait").trim().toLowerCase();
        if (["landscape", "horizontal", "ngang", "l", "h"].includes(o)) {
            this.orientation = "landscape";
            this.pageW = IN(11);
            this.pageH = IN(8.5);
            this.sideMargin = LANDSCAPE_SIDE_MARGIN[this.widthLevel] ?? 0.6;
            this.contentWidth = Math.round((11.0 - 2 * this.sideMargin) * 100) / 100;
        }
        else {
            this.orientation = "portrait";
            this.pageW = IN(8.5);
            this.pageH = IN(11);
            this.sideMargin = 1.0;
            this.contentWidth = 6.5;
        }
    }
    // ============== COVER PAGE ==============
    addCoverPage(titleLine1, titleLine2, subtitle, versionDate, logoPath, docCode) {
        const code = docCode ?? this.docCode;
        const headerParagraphs = [
            new Paragraph({
                children: [],
                shading: { type: ShadingType.SOLID, fill: NAVY_HEX, color: NAVY_HEX },
                spacing: { before: 0, after: 0, line: 40, lineRule: LineRuleType.EXACT },
            }),
            new Paragraph({
                children: [textRun(this.headline.toUpperCase(), { size: 10, bold: true, color: WHITE_HEX })],
                shading: { type: ShadingType.SOLID, fill: NAVY_HEX, color: NAVY_HEX },
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0, line: 240, lineRule: LineRuleType.EXACT },
            }),
            new Paragraph({
                children: [textRun(this.docTitle.toUpperCase(), { size: 10, bold: true, color: WHITE_HEX })],
                shading: { type: ShadingType.SOLID, fill: NAVY_HEX, color: NAVY_HEX },
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0, line: 240, lineRule: LineRuleType.EXACT },
            }),
            new Paragraph({
                children: [],
                shading: { type: ShadingType.SOLID, fill: NAVY_HEX, color: NAVY_HEX },
                spacing: { before: 0, after: 0, line: 40, lineRule: LineRuleType.EXACT },
            }),
        ];
        const coverHeader = new Header({ children: headerParagraphs });
        const bodyElements = [];
        if (logoPath && fs.existsSync(logoPath)) {
            const imgData = fs.readFileSync(logoPath);
            bodyElements.push(new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 200 },
                indent: { left: IN(1), right: IN(1) },
                children: [
                    new ImageRun({
                        data: imgData,
                        transformation: { width: Math.round(1.56 * 96), height: Math.round(1.56 * 96 * 0.4) },
                    }),
                ],
            }));
        }
        bodyElements.push(new Paragraph({
            children: [textRun(titleLine1, { size: 24, bold: true, color: DARK_HEX })],
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 120 },
            indent: { left: IN(1), right: IN(1) },
        }), new Paragraph({
            children: [textRun(titleLine2, { size: 20, bold: true, color: NAVY_HEX })],
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 200 },
            indent: { left: IN(1), right: IN(1) },
        }), 
        // Gold divider
        new Paragraph({
            children: [],
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 200 },
            indent: { left: IN(1), right: IN(1) },
            border: { bottom: { color: GOLD_HEX, size: 12, style: BorderStyle.SINGLE, space: 4 } },
        }), new Paragraph({
            children: [textRun(subtitle, { size: 12, italic: true, color: LIGHT_HEX })],
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 200 },
            indent: { left: IN(1), right: IN(1) },
        }), new Paragraph({
            children: [textRun(versionDate, { size: 11, color: GREY_HEX })],
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 80 },
            indent: { left: IN(1), right: IN(1) },
        }), new Paragraph({
            children: [textRun(`Document Code: ${code}`, { size: 11, bold: true, color: GREY_HEX })],
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 200 },
            indent: { left: IN(1), right: IN(1) },
        }), new Paragraph({
            children: [textRun("CONFIDENTIAL", { size: 14, bold: true, color: RED_HEX, allCaps: true })],
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            indent: { left: IN(1), right: IN(1) },
        }));
        this._coverElements = { header: coverHeader, body: bodyElements };
    }
    // ============== BEGIN CONTENT SECTION ==============
    beginContentSection(_preserveHeaderFooter = false) {
        const hdr = new Header({
            children: [
                new Paragraph({
                    children: [textRun(`${this.docCode} — ${this.docTitle}`, { size: 9, color: NAVY_HEX })],
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 80, line: 240, lineRule: LineRuleType.AUTO },
                    border: { bottom: { color: NAVY_HEX, size: 4, style: BorderStyle.SINGLE, space: 4 } },
                }),
            ],
        });
        const footerLeftWidth = this.contentWidth - 2.5;
        const ftr = new Footer({
            children: [
                // Navy top border paragraph
                new Paragraph({
                    children: [],
                    spacing: { before: 80, after: 0, line: 80, lineRule: LineRuleType.EXACT },
                    border: { top: { color: NAVY_HEX, size: 4, style: BorderStyle.SINGLE, space: 4 } },
                }),
                // 1×2 table for CONFIDENTIAL | Page X of Y
                new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    layout: TableLayoutType.AUTOFIT,
                    borders: {
                        top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                        bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                        left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                        right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                        insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                    },
                    rows: [
                        new TableRow({
                            children: [
                                new TableCell({
                                    width: { size: IN(footerLeftWidth), type: WidthType.DXA },
                                    borders: { top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } },
                                    children: [
                                        new Paragraph({
                                            children: [textRun(this.footerText, { size: 9, bold: true, color: RED_HEX })],
                                            alignment: AlignmentType.LEFT,
                                            spacing: { before: 0, after: 0, line: 240, lineRule: LineRuleType.AUTO },
                                        }),
                                    ],
                                }),
                                new TableCell({
                                    width: { size: IN(2.5), type: WidthType.DXA },
                                    borders: { top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } },
                                    children: [
                                        new Paragraph({
                                            children: [
                                                textRun("Page ", { size: 9, color: GREY_HEX }),
                                                new TextRun({ children: [PageNumber.CURRENT], size: PT(9), color: GREY_HEX }),
                                                textRun(" of ", { size: 9, color: GREY_HEX }),
                                                new TextRun({ children: [PageNumber.TOTAL_PAGES], size: PT(9), color: GREY_HEX }),
                                            ],
                                            alignment: AlignmentType.RIGHT,
                                            spacing: { before: 0, after: 0, line: 240, lineRule: LineRuleType.AUTO },
                                        }),
                                    ],
                                }),
                            ],
                        }),
                    ],
                }),
            ],
        });
        const isLandscape = this.orientation === "landscape";
        this._currentSection = {
            header: hdr,
            footer: ftr,
            children: [],
            properties: {
                type: SectionType.NEXT_PAGE,
                page: {
                    size: {
                        width: isLandscape ? IN(11) : IN(8.5),
                        height: isLandscape ? IN(8.5) : IN(11),
                        orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
                    },
                },
                margin: {
                    top: IN(1),
                    bottom: IN(1),
                    left: IN(this.sideMargin),
                    right: IN(this.sideMargin),
                },
            },
        };
        this._sections.push(this._currentSection);
    }
    _add(el) {
        if (this._currentSection) {
            this._currentSection.children.push(el);
        }
        else {
            // Before beginContentSection — accumulate on cover body
            this._coverElements?.body.push(el);
        }
    }
    // ============== HEADINGS ==============
    addH1(text, pageBreakBefore = true) {
        const p = new Paragraph({
            children: [textRun(text, { size: 18, bold: true, color: NAVY_HEX })],
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 120 },
            pageBreakBefore,
            keepNext: true,
            keepLines: true,
            border: { bottom: { color: GOLD_HEX, size: 12, style: BorderStyle.SINGLE, space: 4 } },
        });
        this._add(p);
        return p;
    }
    addH2(text) {
        const p = new Paragraph({
            children: [textRun(text, { size: 14, bold: true, color: DARK_HEX })],
            alignment: AlignmentType.LEFT,
            spacing: { before: 200, after: 80 },
            keepNext: true,
            keepLines: true,
        });
        this._add(p);
        return p;
    }
    addH3(text) {
        const p = new Paragraph({
            children: [textRun(text, { size: 12, bold: true, color: LIGHT_HEX })],
            alignment: AlignmentType.LEFT,
            spacing: { before: 160, after: 60 },
            keepNext: true,
            keepLines: true,
        });
        this._add(p);
        return p;
    }
    // ============== BODY ==============
    addPara(text) {
        const p = new Paragraph({
            children: [textRun(text, { size: 12, color: BODY_HEX })],
            alignment: AlignmentType.BOTH,
            spacing: spacingProps(0, 120, 340),
        });
        this._add(p);
        return p;
    }
    addBullet(text, boldPrefix) {
        const runs = [textRun("• ", { size: 12, color: BODY_HEX })];
        if (boldPrefix)
            runs.push(textRun(`${boldPrefix}: `, { size: 12, bold: true, color: BODY_HEX }));
        runs.push(textRun(text, { size: 12, color: BODY_HEX }));
        const p = new Paragraph({
            children: runs,
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 80 },
            indent: { left: 360 },
        });
        this._add(p);
        return p;
    }
    addNote(text) {
        const p = new Paragraph({
            children: [textRun(text, { size: 10, italic: true, color: GREY_HEX })],
            alignment: AlignmentType.LEFT,
            spacing: { before: 60, after: 120 },
        });
        this._add(p);
        return p;
    }
    // ============== TABLES ==============
    addTable(headers, rows, colWidths, centerCols, urlCols, _noCharWrap = true) {
        const cw = this.contentWidth;
        const nCols = headers.length;
        let widths = colWidths ?? Array(nCols).fill(cw / nCols);
        const total = widths.reduce((a, b) => a + b, 0);
        if (Math.abs(total - cw) > 0.05)
            widths = widths.map(w => w * (cw / total));
        const centerSet = new Set(centerCols ?? []);
        const urlSet = new Set(urlCols ?? []);
        const borderDef = (sz) => ({
            top: makeBorderDef(BORDER_GREY_HEX, sz),
            bottom: makeBorderDef(BORDER_GREY_HEX, sz),
            left: makeBorderDef(BORDER_GREY_HEX, sz),
            right: makeBorderDef(BORDER_GREY_HEX, sz),
        });
        const headerRow = new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: headers.map((h, i) => new TableCell({
                width: { size: IN(widths[i]), type: WidthType.DXA },
                shading: { type: ShadingType.SOLID, fill: NAVY_HEX, color: NAVY_HEX },
                borders: borderDef(8),
                margins: { top: 80, bottom: 80, left: 120, right: 120 },
                verticalAlign: VerticalAlign.CENTER,
                children: [
                    new Paragraph({
                        children: [textRun(String(h), { size: 12, bold: true, color: WHITE_HEX })],
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 0, line: 260, lineRule: LineRuleType.AUTO },
                    }),
                ],
            })),
        });
        const dataRows = rows.map((rowData, rIdx) => {
            const fill = rIdx % 2 === 0 ? TABLE_ALT_HEX : WHITE_HEX;
            return new TableRow({
                cantSplit: true,
                children: rowData.map((val, i) => {
                    let disp = String(val);
                    if (urlSet.has(i))
                        disp = noBreak(truncateToWidth(disp, widths[i], 12));
                    return new TableCell({
                        width: { size: IN(widths[i]), type: WidthType.DXA },
                        shading: { type: ShadingType.SOLID, fill, color: fill },
                        borders: borderDef(4),
                        margins: { top: 80, bottom: 80, left: 120, right: 120 },
                        verticalAlign: VerticalAlign.TOP,
                        children: [
                            new Paragraph({
                                children: [textRun(disp, { size: 12, color: BODY_HEX })],
                                alignment: centerSet.has(i) ? AlignmentType.CENTER : AlignmentType.LEFT,
                                spacing: { before: 0, after: 0, line: 260, lineRule: LineRuleType.AUTO },
                            }),
                        ],
                    });
                }),
            });
        });
        const tbl = new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.AUTOFIT,
            rows: [headerRow, ...dataRows],
        });
        this._add(tbl);
        this._add(new Paragraph({ children: [], spacing: { before: 0, after: 120 } }));
        return tbl;
    }
    // ============== CALLOUT BOX ==============
    addCalloutBox(text, title = "KEY INSIGHT") {
        const tbl = new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.AUTOFIT,
            rows: [
                new TableRow({
                    children: [
                        new TableCell({
                            width: { size: IN(this.contentWidth), type: WidthType.DXA },
                            shading: { type: ShadingType.SOLID, fill: INFO_BOX_BG_HEX, color: INFO_BOX_BG_HEX },
                            borders: {
                                top: makeBorderDef(NAVY_HEX, 16),
                                right: makeBorderDef(NAVY_HEX, 16),
                                bottom: makeBorderDef(NAVY_HEX, 16),
                                left: makeBorderDef(NAVY_HEX, 48),
                            },
                            margins: { top: 120, bottom: 120, left: 200, right: 120 },
                            verticalAlign: VerticalAlign.TOP,
                            children: [
                                new Paragraph({
                                    children: [textRun(title, { size: 11, bold: true, color: NAVY_HEX })],
                                    alignment: AlignmentType.LEFT,
                                    spacing: { before: 0, after: 80, line: 260, lineRule: LineRuleType.AUTO },
                                }),
                                new Paragraph({
                                    children: [textRun(text, { size: 11, color: DARK_HEX })],
                                    alignment: AlignmentType.LEFT,
                                    spacing: { before: 0, after: 0, line: 280, lineRule: LineRuleType.AUTO },
                                }),
                            ],
                        }),
                    ],
                }),
            ],
        });
        this._add(tbl);
        this._add(new Paragraph({ children: [], spacing: { before: 0, after: 120 } }));
        return tbl;
    }
    // ============== TOC PLACEHOLDER ==============
    /**
     * Add a 1-row placeholder TOC table directly under the TOC H1.
     * finalize.ts will swap this for a real Word TOC field.
     * MUST be placed immediately after addH1('Mục lục', false) with no paragraph between.
     */
    addTocPlaceholder() {
        const tbl = new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
                new TableRow({
                    children: [
                        new TableCell({
                            children: [
                                new Paragraph({
                                    children: [textRun("Nhấn F9 để cập nhật Mục lục / Press F9 to update TOC.", { size: 10, italic: true, color: GREY_HEX })],
                                    alignment: AlignmentType.CENTER,
                                    spacing: { before: 80, after: 80 },
                                }),
                            ],
                        }),
                    ],
                }),
            ],
        });
        this._add(tbl);
    }
    // ============== UTILITY ==============
    addPageBreak() {
        this._add(new Paragraph({ children: [new TextRun({ break: 1 })], spacing: { before: 0, after: 0 } }));
    }
    addFigure(imagePath, caption, widthIn) {
        this._figureCount++;
        const w = widthIn ?? Math.round((this.contentWidth - 0.2) * 100) / 100;
        const imgData = fs.readFileSync(imagePath);
        const imgPx = Math.round(w * 96);
        this._add(new Paragraph({
            children: [new ImageRun({ data: imgData, transformation: { width: imgPx, height: Math.round(imgPx * 0.6) } })],
            alignment: AlignmentType.CENTER,
            spacing: { before: 160, after: 40 },
        }));
        const [num, rest] = caption.includes("—") ? caption.split("—").map(s => s.trim()) : [caption, ""];
        this._add(new Paragraph({
            children: [
                textRun(num + (rest ? ". " : ""), { size: 10, bold: true, color: NAVY_HEX }),
                ...(rest ? [textRun(rest, { size: 10, italic: true, color: GREY_HEX })] : []),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 200 },
        }));
    }
    estimatePages() {
        let tableCount = 0;
        for (const sec of this._sections) {
            for (const el of sec.children) {
                if (el instanceof Table)
                    tableCount++;
            }
        }
        // Rough estimate: 1 table ≈ 0.5 pages, plus a base from section count
        return Math.max(1, this._sections.length + Math.floor(tableCount * 0.5));
    }
    async save() {
        const isLandscape = this.orientation === "landscape";
        const coverMargin = { top: 0, bottom: IN(1), left: 0, right: 0 };
        const sections = [];
        // Cover section
        if (this._coverElements) {
            sections.push({
                properties: {
                    type: SectionType.CONTINUOUS,
                    page: {
                        size: {
                            width: isLandscape ? IN(11) : IN(8.5),
                            height: isLandscape ? IN(8.5) : IN(11),
                            orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
                        },
                        margin: coverMargin,
                    },
                    verticalAlign: "center",
                },
                headers: { default: this._coverElements.header },
                children: this._coverElements.body,
            });
        }
        // Content sections
        for (const sec of this._sections) {
            sections.push({
                properties: {
                    ...sec.properties,
                    verticalAlign: "top",
                    headerDistance: IN(0.5),
                    footerDistance: IN(0.5),
                },
                headers: { default: sec.header },
                footers: { default: sec.footer },
                children: sec.children,
            });
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const doc = new Document({ sections: sections });
        const buffer = await Packer.toBuffer(doc);
        fs.writeFileSync(this.outputPath, buffer);
        const pages = this.estimatePages();
        console.log(`Saved: ${this.outputPath} (~${pages} pages)`);
        return pages;
    }
}
