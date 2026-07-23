/**
 * Generate a DS01-styled Excel citation workbook.
 * TypeScript port of create_citation_excel.py — uses ExcelJS.
 *
 * Usage (CLI):
 *   npx tsx create_citation_excel.ts <input.json> <output.xlsx>
 */
import * as fs from "node:fs";
import ExcelJS from "exceljs";

export interface Citation {
  STT?: string | number;
  Loại?: string;
  "Tác giả"?: string;
  Năm?: string | number;
  "Tiêu đề"?: string;
  "Tạp chí / Nhà xuất bản"?: string;
  "Tập/Số"?: string;
  DOI?: string;
  URL?: string;
  "Ngày truy cập"?: string;
  "Ghi chú"?: string;
  [key: string]: unknown;
}

const HEADERS = [
  "STT", "Loại", "Tác giả", "Năm", "Tiêu đề",
  "Tạp chí / Nhà xuất bản", "Tập/Số", "DOI", "URL",
  "Ngày truy cập", "Ghi chú",
] as const;

const COL_WIDTHS = [5, 15, 40, 8, 60, 25, 20, 25, 60, 15, 40];

const NAVY_ARGB = "FF003D6B";
const ALT_FILL_ARGB = "FFD6EAF8";
const BORDER_COLOR_ARGB = "FFCCCCCC";

function thinBorder(): Partial<ExcelJS.Border> {
  return { style: "thin", color: { argb: BORDER_COLOR_ARGB } };
}

export async function createCitationExcel(citations: Citation[], outputPath: string): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "VNF DS01";
  wb.created = new Date();

  const ws = wb.addWorksheet("Danh mục Tài liệu Tham khảo");

  // Header row
  const headerRow = ws.addRow(HEADERS);
  headerRow.eachCell(cell => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_ARGB } };
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = { top: thinBorder(), left: thinBorder(), bottom: thinBorder(), right: thinBorder() };
  });
  headerRow.height = 28;

  // Column widths
  HEADERS.forEach((_, i) => {
    ws.getColumn(i + 1).width = COL_WIDTHS[i];
  });

  // Data rows
  citations.forEach((citation, idx) => {
    const values = HEADERS.map(h => citation[h] ?? "");
    const row = ws.addRow(values);
    const isAlt = idx % 2 === 1;
    row.eachCell(cell => {
      cell.font = { name: "Calibri", size: 10 };
      cell.alignment = { vertical: "top", wrapText: true };
      cell.border = { top: thinBorder(), left: thinBorder(), bottom: thinBorder(), right: thinBorder() };
      if (isAlt) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ALT_FILL_ARGB } };
      }
    });
  });

  // Autofilter & freeze
  ws.autoFilter = { from: "A1", to: `K${citations.length + 1}` };
  ws.views = [{ state: "frozen", xSplit: 0, ySplit: 1, activeCell: "A2" }];

  await wb.xlsx.writeFile(outputPath);
  console.log(`Created ${outputPath} with ${citations.length} citations.`);
}

// CLI entry-point
const isMain = process.argv[1] && import.meta.url.endsWith(
  process.argv[1].replace(/\\/g, "/").split("/").pop() ?? "",
);

if (isMain) {
  if (process.argv.length !== 4) {
    console.error("Usage: npx tsx create_citation_excel.ts <input.json> <output.xlsx>");
    process.exit(1);
  }
  const data: Citation[] = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  await createCitationExcel(data, process.argv[3]);
}
