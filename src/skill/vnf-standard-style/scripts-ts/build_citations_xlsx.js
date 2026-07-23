/**
 * Phase 4 — Build the Vietnamese-headed citation Excel from citations.json.
 * TypeScript port of build_citations_xlsx.py.
 *
 * USAGE:
 *   npx tsx build_citations_xlsx.ts <citations.json> <output.xlsx>
 */
import * as fs from "node:fs";
import { createCitationExcel } from "./create_citation_excel.js";
const IN_PATH = process.argv[2] ?? "citations.json";
const OUT_PATH = process.argv[3] ?? "Citations.xlsx";
const ACCESS_DATE = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
const data = JSON.parse(fs.readFileSync(IN_PATH, "utf8"));
const rows = data.citations.map(c => ({
    STT: c.id ?? "",
    Loại: c.type ?? "",
    "Tác giả": c.author ?? c.publisher ?? "",
    Năm: c.date ?? "",
    "Tiêu đề": c.title ?? "",
    "Tạp chí / Nhà xuất bản": c.publisher ?? "",
    "Tập/Số": "",
    DOI: "",
    URL: c.url ?? "",
    "Ngày truy cập": ACCESS_DATE,
    "Ghi chú": c.vn_summary ?? "",
}));
await createCitationExcel(rows, OUT_PATH);
