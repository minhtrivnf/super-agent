/**
 * Demo full-flow — đi hết toàn bộ pipeline DS01 TypeScript theo SKILL.md.
 *
 * Chạy:  npx tsx demo_full_flow.ts
 *
 * Tạo ra:
 *   demo-output/VNF_Demo_Report.docx   — báo cáo Word DS01 đầy đủ
 *   demo-output/Citations_Demo.xlsx    — bảng tài liệu tham khảo
 *   demo-output/sample_flow.mmd        — Mermaid source (xem ở mermaid.live)
 *
 * Pipeline (theo SKILL.md build recipe):
 *   Step 0 — Intake: xác nhận headline, footer, orientation
 *   Step 1 — DS01ReportBuilder khởi tạo
 *   Step 2 — Cover page + begin_content_section
 *   Step 3 — TOC heading + placeholder table (finalize sẽ thay bằng real Word TOC)
 *   Step 4 — Build body: H1/H2/H3, para, bullet, note, table, callout
 *   Step 5 — Mermaid flow source (render bằng renderMermaid nếu có mmdc)
 *   Step 6 — rb.save()
 *   Step 7 — finalize (TOC field + cleanup)
 *   Step 8 — Citations Excel
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { DS01ReportBuilder } from "./ds01_helpers.js";
import { mermaidFlow } from "./render_mermaid.js";
import { createCitationExcel, type Citation } from "./create_citation_excel.js";
import { finalizeDocx } from "./finalize.js";

// ─────────────────────────────────────────────────────────
// STEP 0 — INTAKE (confirm before building — per SKILL.md)
// ─────────────────────────────────────────────────────────
const INTAKE = {
  headline: "VNF Documentation System",          // top navy band
  footerText: "Bảo mật nội bộ",                 // bottom-left footer
  orientation: "portrait" as const,              // 'portrait' | 'landscape'
  width: "wider" as const,                       // landscape only: 'wide' | 'wider' | 'widest'
  docCode: "VNF-RD-2025-001",
  docTitle: "Báo cáo Phân tích Thị trường Gia vị Việt Nam",
};

const OUT_DIR = "./demo-output";
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR);
const DOCX_OUT = path.join(OUT_DIR, "VNF_Demo_Report.docx");
const LOGO_PATH = path.join("..", "assets", "logo-vnf.png");

console.log("──────────────────────────────────────────────────");
console.log("VNF DS01 Full-Flow Demo — TypeScript port");
console.log("──────────────────────────────────────────────────");
console.log(`Intake:  ${INTAKE.orientation} | headline="${INTAKE.headline}" | footer="${INTAKE.footerText}"`);

// ─────────────────────────────────────────────────────────
// STEP 1 — Khởi tạo builder
// ─────────────────────────────────────────────────────────
const rb = new DS01ReportBuilder({
  outputPath: DOCX_OUT,
  docCode: INTAKE.docCode,
  docTitle: INTAKE.docTitle,
  orientation: INTAKE.orientation,
  width: INTAKE.width,
  headline: INTAKE.headline,
  footerText: INTAKE.footerText,
});
console.log(`\n[Step 1] Builder: ${rb.orientation}, contentWidth=${rb.contentWidth}in`);

// ─────────────────────────────────────────────────────────
// STEP 2 — Cover page + begin content section
// ─────────────────────────────────────────────────────────
rb.addCoverPage(
  "Hệ thống Tài liệu VNF",
  "Phân tích Thị trường Gia vị Việt Nam Q3/2025",
  "Báo cáo Nghiên cứu & Phát triển — Nội bộ",
  "v1.0 — Tháng 7/2025",
  fs.existsSync(LOGO_PATH) ? LOGO_PATH : undefined,
);
console.log("[Step 2] Cover page added");

rb.beginContentSection(false);
console.log("[Step 2] Content section started");

// ─────────────────────────────────────────────────────────
// STEP 3 — TOC heading + placeholder
// (finalize sẽ thay bằng real Word TOC field)
// ─────────────────────────────────────────────────────────
rb.addH1("Mục lục", false);
rb.addTocPlaceholder();          // placeholder table — finalize.ts replaces this
console.log("[Step 3] TOC placeholder added");

// ─────────────────────────────────────────────────────────
// STEP 4 — Build body content
// ─────────────────────────────────────────────────────────
console.log("[Step 4] Building body...");

// ── Mục 1 ──
rb.addH1("1. Tổng quan Thị trường");
rb.addPara(
  "Thị trường gia vị Việt Nam đang tăng trưởng mạnh với CAGR đạt 8,4% giai đoạn 2022–2025. " +
  "Nhu cầu tiêu dùng trong nước tăng đều, đặc biệt ở phân khúc gia vị chế biến sẵn và gia vị " +
  "hữu cơ cao cấp. Xuất khẩu sang ASEAN và thị trường Nhật Bản, Hàn Quốc ghi nhận tăng trưởng ấn tượng."
);
rb.addNote("Nguồn: Bộ Công Thương — Báo cáo ngành hàng gia vị 2024.");

rb.addH2("1.1 Phân khúc sản phẩm chủ lực");
rb.addBullet("Nước mắm và gia vị lỏng — chiếm 38% thị phần giá trị", "Dẫn đầu");
rb.addBullet("Gia vị khô (bột ớt, bột ngũ vị hương, muối tinh) — 27%", "Thứ hai");
rb.addBullet("Tương ớt và tương cà — 21%", "Thứ ba");
rb.addBullet("Gia vị hữu cơ cao cấp — 14% và đang tăng nhanh", "Tiềm năng");

rb.addH2("1.2 Thị phần theo doanh nghiệp");
rb.addTable(
  ["#", "Doanh nghiệp", "Sản phẩm chủ lực", "Thị phần (%)", "Tăng trưởng YoY"],
  [
    [1, "VNF (Vietnam Food JSC)", "Nước mắm, gia vị tổng hợp", "23.5", "+6.2%"],
    [2, "Masan Consumer", "Nước mắm Nam Ngư, Chinsu", "19.8", "+4.1%"],
    [3, "Cholimex Food", "Tương ớt, tương cà", "12.3", "+7.8%"],
    [4, "Thiên Hương", "Gia vị bột khô", "9.7", "+3.2%"],
    [5, "Các thương hiệu khác", "Đa dạng", "34.7", "+2.9%"],
  ],
  [0.4, 2.3, 2.5, 1.5, 1.6],
  [0, 3],  // căn giữa cột # và Thị phần
);

rb.addCalloutBox(
  "VNF giữ vị trí dẫn đầu thị trường với 23,5% thị phần — " +
  "tăng 1,8 điểm phần trăm so với Q3/2024. Chiến lược đa dạng hóa danh mục " +
  "và mở rộng kênh online đang phát huy hiệu quả rõ rệt.",
  "ĐIỂM NỔI BẬT",
);

// ── Mục 2 ──
rb.addH1("2. Phân tích Chuỗi Giá trị");

rb.addH2("2.1 Sơ đồ quy trình sản xuất");
rb.addPara(
  "Quy trình sản xuất gia vị tại VNF bao gồm 7 giai đoạn chính, từ thu mua nguyên liệu " +
  "đến phân phối. Mỗi giai đoạn đều có kiểm soát chất lượng nghiêm ngặt theo tiêu chuẩn HACCP."
);

// STEP 5 — Mermaid flow source
const flowSteps = [
  "Thu mua NL", "Kiểm định NL", "Sơ chế", "Chế biến",
  "Kiểm tra CL", "Đóng gói", "Phân phối",
];
const flowSrc = mermaidFlow(flowSteps, "LR");
fs.writeFileSync(path.join(OUT_DIR, "sample_flow.mmd"), flowSrc, "utf8");
console.log(`[Step 5] Mermaid source saved (${flowSteps.length} steps)`);
console.log("         → Xem tại: https://mermaid.live/edit (paste nội dung sample_flow.mmd)");
console.log("         → Hoặc render: mmdc -i sample_flow.mmd -o flow.png");

rb.addNote(
  "Hình 2.1 — Quy trình sản xuất 7 bước. " +
  "Mermaid source đã lưu tại demo-output/sample_flow.mmd — render bằng: " +
  "mmdc -i sample_flow.mmd -o flow.png  rồi gọi rb.addFigure('flow.png', 'Hình 2.1 — ...')"
);

rb.addH2("2.2 Phân tích chi phí");
rb.addTable(
  ["Giai đoạn", "Chi phí (tỷ VND)", "% Tổng chi phí", "Cơ hội tối ưu"],
  [
    ["Nguyên liệu thô", "142.5", "38.2%", "Hợp đồng dài hạn với vùng nguyên liệu"],
    ["Chế biến & SX", "98.3", "26.4%", "Tự động hóa dây chuyền đóng gói"],
    ["Đóng gói & Nhãn", "45.7", "12.3%", "Tái thiết kế bao bì giảm vật liệu 15%"],
    ["Logistics & Phân phối", "62.1", "16.7%", "Tối ưu tuyến đường giao hàng"],
    ["Quản lý & Marketing", "24.4", "6.5%", "Số hóa quy trình nội bộ"],
  ],
  [2.5, 1.8, 1.8, 3.2],
  [1, 2],  // căn giữa cột số
);

// ── Mục 3 ──
rb.addH1("3. Định hướng Chiến lược 2025–2027");

rb.addH2("3.1 Mục tiêu tăng trưởng");
rb.addPara(
  "Dựa trên phân tích thị trường và năng lực nội tại, VNF đặt mục tiêu tăng thị phần " +
  "lên 28% vào cuối năm 2027, tập trung vào 3 trọng tâm chiến lược."
);
rb.addBullet("Mở rộng danh mục gia vị hữu cơ cao cấp", "Chiến lược 1");
rb.addBullet("Tăng cường xuất khẩu sang ASEAN và Đông Bắc Á", "Chiến lược 2");
rb.addBullet("Đẩy mạnh kênh thương mại điện tử và D2C", "Chiến lược 3");

rb.addH2("3.2 KPI theo dõi");
rb.addTable(
  ["KPI", "2024 (TT)", "2025 (Kế hoạch)", "2026 (Kế hoạch)", "2027 (Mục tiêu)"],
  [
    ["Doanh thu (tỷ VND)", "374", "415", "468", "530"],
    ["Thị phần (%)", "23.5", "25.0", "26.5", "28.0"],
    ["Tỷ suất lợi nhuận gộp", "32.1%", "33.5%", "35.0%", "37.0%"],
    ["SKU hữu cơ", "12", "20", "35", "50"],
    ["Thị trường xuất khẩu", "5", "7", "10", "14"],
  ],
  [2.8, 1.2, 1.5, 1.5, 1.5],
  [1, 2, 3, 4],
);

rb.addCalloutBox(
  "Mục tiêu doanh thu 530 tỷ VND năm 2027 đòi hỏi CAGR 12,3% — khả thi nếu triển khai " +
  "đồng bộ 3 chiến lược và duy trì đầu tư R&D ở mức ≥ 4% doanh thu.",
  "ĐIỀU KIỆN THEN CHỐT",
);

rb.addH2("3.3 Rủi ro và giảm thiểu");
rb.addTable(
  ["Rủi ro", "Mức độ", "Kế hoạch giảm thiểu"],
  [
    ["Biến động giá nguyên liệu", "Cao", "Hợp đồng kỳ hạn 6 tháng, đa dạng nhà cung cấp"],
    ["Cạnh tranh từ thương hiệu nước ngoài", "Trung bình", "Đẩy mạnh thương hiệu địa phương, R&D"],
    ["Thay đổi quy định ATTP", "Trung bình", "Hệ thống kiểm soát chất lượng proactive"],
    ["Biến động tỷ giá xuất khẩu", "Thấp", "Hedging ngoại tệ định kỳ"],
  ],
  [2.5, 1.3, 4.5],
  [],
);

// ── Tài liệu tham khảo ──
rb.addH1("Tài liệu Tham khảo");
rb.addPara("Danh sách đầy đủ xem tại file Citations_Demo.xlsx đính kèm.");
rb.addNote(
  "Các số liệu thị trường dựa trên báo cáo Bộ Công Thương 2024, Nielsen Việt Nam Q2/2025, " +
  "và dữ liệu nội bộ VNF R&D. Chỉ để sử dụng nội bộ."
);

// ─────────────────────────────────────────────────────────
// STEP 6 — Save
// ─────────────────────────────────────────────────────────
const pages = await rb.save();
console.log(`[Step 6] Saved: ${DOCX_OUT} (~${pages} pages)`);

// ─────────────────────────────────────────────────────────
// STEP 7 — Finalize (TOC field + blank-page cleanup)
// ─────────────────────────────────────────────────────────
console.log("\n[Step 7] Running finalize...");
try {
  await finalizeDocx(path.resolve(DOCX_OUT), ["Mục lục", "MỤC LỤC", "Table of Contents"]);
  console.log("✓ finalize OK");
} catch (err) {
  console.warn("⚠ finalize:", (err as Error).message);
}

// ─────────────────────────────────────────────────────────
// STEP 8 — Citations Excel
// ─────────────────────────────────────────────────────────
console.log("\n[Step 8] Building citations Excel...");
const citations: Citation[] = [
  {
    STT: 1, Loại: "Báo cáo chính phủ",
    "Tác giả": "Bộ Công Thương Việt Nam", Năm: 2024,
    "Tiêu đề": "Báo cáo thường niên ngành công nghiệp thực phẩm 2024",
    "Tạp chí / Nhà xuất bản": "Bộ Công Thương", "Tập/Số": "",
    DOI: "", URL: "https://moit.gov.vn/reports/food-industry-2024",
    "Ngày truy cập": "2025-07-15",
    "Ghi chú": "Số liệu tổng quan ngành, thị phần theo doanh nghiệp",
  },
  {
    STT: 2, Loại: "Báo cáo thị trường",
    "Tác giả": "Nielsen Vietnam", Năm: 2025,
    "Tiêu đề": "Vietnam FMCG Market Tracker Q2/2025 — Condiments & Sauces",
    "Tạp chí / Nhà xuất bản": "Nielsen IQ Vietnam", "Tập/Số": "Q2/2025",
    DOI: "", URL: "",
    "Ngày truy cập": "2025-07-10",
    "Ghi chú": "Dữ liệu POS bán lẻ hiện đại, tốc độ tăng trưởng danh mục",
  },
  {
    STT: 3, Loại: "Nghiên cứu khoa học",
    "Tác giả": "Nguyễn Thị Bích et al.", Năm: 2023,
    "Tiêu đề": "Consumer Preferences for Organic Condiments in Southeast Asia",
    "Tạp chí / Nhà xuất bản": "Journal of Food Science", "Tập/Số": "88(12)",
    DOI: "10.1111/1750-3841.16789", URL: "",
    "Ngày truy cập": "2025-06-20",
    "Ghi chú": "Nghiên cứu hành vi tiêu dùng gia vị hữu cơ ASEAN",
  },
  {
    STT: 4, Loại: "Báo cáo nội bộ",
    "Tác giả": "VNF R&D Department", Năm: 2025,
    "Tiêu đề": "Chiến lược phát triển sản phẩm gia vị hữu cơ 2025–2027",
    "Tạp chí / Nhà xuất bản": "VNF Internal", "Tập/Số": "",
    DOI: "", URL: "",
    "Ngày truy cập": "2025-07-23",
    "Ghi chú": "Tài liệu mật — chỉ lưu hành nội bộ",
  },
];

const xlsxOut = path.join(OUT_DIR, "Citations_Demo.xlsx");
await createCitationExcel(citations, xlsxOut);
console.log(`✓ Citations Excel: ${xlsxOut}`);

// ─────────────────────────────────────────────────────────
// SUMMARY
// ─────────────────────────────────────────────────────────
console.log("\n──────────────────────────────────────────────────");
console.log("HOÀN TẤT — Files đã tạo:");
for (const f of fs.readdirSync(OUT_DIR).sort()) {
  const stat = fs.statSync(path.join(OUT_DIR, f));
  console.log(`  ${f.padEnd(35)} ${(stat.size / 1024).toFixed(1).padStart(7)} KB`);
}
console.log("──────────────────────────────────────────────────");
console.log("Bước tiếp theo:");
console.log("  1. Mở VNF_Demo_Report.docx trong Word → nhấn F9 để cập nhật TOC");
console.log("  2. Mở Citations_Demo.xlsx để xem bảng tham khảo");
console.log("  3. Paste sample_flow.mmd vào https://mermaid.live để xem sơ đồ");
console.log("  4. Nếu có mmdc: npx mmdc -i demo-output/sample_flow.mmd -o flow.png");
