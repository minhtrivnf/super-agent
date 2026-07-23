/**
 * Manual test script — chạy:  npx tsx test.ts
 *
 * Test 1: create_citation_excel  → Citations_test.xlsx
 * Test 2: mermaidFlow source     → in ra console (không cần mmdc)
 * Test 3: DS01ReportBuilder      → Test_Report.docx
 * Test 4: finalize               → sửa Test_Report.docx in-place
 */
import * as fs from "node:fs";
import * as path from "node:path";
const OUT_DIR = "./test-output";
if (!fs.existsSync(OUT_DIR))
    fs.mkdirSync(OUT_DIR);
// ─────────────────────────────────────────────────────────
// TEST 1 — citation Excel
// ─────────────────────────────────────────────────────────
console.log("\n=== TEST 1: create_citation_excel ===");
import { createCitationExcel } from "./create_citation_excel.js";
const sampleCitations = [
    {
        STT: 1, Loại: "Báo cáo", "Tác giả": "Bộ Nông nghiệp", Năm: 2024,
        "Tiêu đề": "Báo cáo ngành hàng thực phẩm Việt Nam",
        "Tạp chí / Nhà xuất bản": "Bộ NN&PTNT", "Tập/Số": "",
        DOI: "", URL: "https://example.com/report1",
        "Ngày truy cập": "2025-01-15", "Ghi chú": "Tài liệu tham khảo chính",
    },
    {
        STT: 2, Loại: "Bài báo khoa học", "Tác giả": "Nguyễn Văn A", Năm: 2023,
        "Tiêu đề": "Xu hướng tiêu dùng thực phẩm hữu cơ",
        "Tạp chí / Nhà xuất bản": "Tạp chí Dinh dưỡng", "Tập/Số": "12(3)",
        DOI: "10.1234/xyz", URL: "",
        "Ngày truy cập": "2025-02-01", "Ghi chú": "",
    },
    {
        STT: 3, Loại: "Website", "Tác giả": "VNF R&D Team", Năm: 2025,
        "Tiêu đề": "Phân tích thị trường gia vị Đông Nam Á — Báo cáo nội bộ Q1/2025",
        "Tạp chí / Nhà xuất bản": "VNF Internal", "Tập/Số": "",
        DOI: "", URL: "https://internal.vnfoods.vn/reports/spice-sea-q1-2025",
        "Ngày truy cập": "2025-07-23", "Ghi chú": "Confidential",
    },
];
const xlsxOut = path.join(OUT_DIR, "Citations_test.xlsx");
await createCitationExcel(sampleCitations, xlsxOut);
console.log(`✓ Excel created: ${xlsxOut}`);
// ─────────────────────────────────────────────────────────
// TEST 2 — mermaidFlow string generation (no mmdc needed)
// ─────────────────────────────────────────────────────────
console.log("\n=== TEST 2: mermaidFlow (string only) ===");
import { mermaidFlow } from "./render_mermaid.js";
const flowSrc = mermaidFlow(["Thu hoạch", "Rửa sạch", "Sấy khô", "Nghiền mịn", "Đóng gói", "Xuất xưởng"], "LR");
console.log("Generated Mermaid source:\n");
console.log(flowSrc);
fs.writeFileSync(path.join(OUT_DIR, "sample_flow.mmd"), flowSrc, "utf8");
console.log(`✓ Mermaid source saved: ${path.join(OUT_DIR, "sample_flow.mmd")}`);
// Test with decisions
const flowWithBranch = mermaidFlow(["Kiểm tra chất lượng", "Đạt chuẩn", "Loại bỏ"], "TD", { 0: [["Đạt", 1], ["Không đạt", 2]] });
console.log("\nFlow with branch:\n" + flowWithBranch);
// ─────────────────────────────────────────────────────────
// TEST 3 — DS01ReportBuilder → docx
// ─────────────────────────────────────────────────────────
console.log("\n=== TEST 3: DS01ReportBuilder ===");
import { DS01ReportBuilder } from "./ds01_helpers.js";
const docOut = path.join(OUT_DIR, "Test_Report.docx");
const rb = new DS01ReportBuilder({
    outputPath: docOut,
    docCode: "VNF-TEST-001",
    docTitle: "Báo cáo Kiểm thử DS01",
    orientation: "portrait",
    headline: "VNF Documentation System",
    footerText: "Bảo mật nội bộ",
});
const logoPath = path.join("..", "assets", "logo-vnf.png");
rb.addCoverPage("Hệ thống Tài liệu VNF", "Báo cáo Kiểm thử DS01 TypeScript", "Phiên bản thử nghiệm — Không để phân phối", "v1.0 — Tháng 7/2025", fs.existsSync(logoPath) ? logoPath : undefined);
rb.beginContentSection();
rb.addH1("1. Giới thiệu", false);
rb.addPara("Đây là đoạn văn bản thử nghiệm để kiểm tra DS01ReportBuilder TypeScript. Nội dung được căn đều hai bên (justified) theo chuẩn DS01 v6.0 của VNF.");
rb.addBullet("Mục đầu tiên — văn bản bình thường");
rb.addBullet("Mục thứ hai với tiêu đề in đậm", "Chú ý");
rb.addNote("Đây là ghi chú nhỏ, in nghiêng, màu xám.");
rb.addH2("1.1 Bảng dữ liệu mẫu");
rb.addTable(["STT", "Sản phẩm", "Danh mục", "Thị phần (%)"], [
    [1, "Nước mắm VNF", "Gia vị", "23.5"],
    [2, "Tương ớt VNF", "Gia vị", "18.2"],
    [3, "Bột ngũ vị hương", "Gia vị", "12.7"],
    [4, "Muối tinh VNF", "Gia vị", "9.1"],
], [0.5, 2.5, 1.8, 1.7], [0, 3]);
rb.addH2("1.2 Callout Box");
rb.addCalloutBox("DS01 TypeScript port hoạt động chính xác — builder pattern thu thập elements rồi tổng hợp khi gọi save().", "PHÁT HIỆN CHÍNH");
rb.addH1("2. Kết luận", true);
rb.addPara("Bản port TypeScript đã được kiểm thử thành công. Tất cả các thành phần cốt lõi (cover, headings, tables, callouts) hoạt động đúng theo spec DS01 v6.0.");
rb.addPara("Bước tiếp theo: chạy finalize.ts để inject TOC field thật vào file docx.");
const pages = await rb.save();
console.log(`✓ Document created: ${docOut} (~${pages} pages estimated)`);
// ─────────────────────────────────────────────────────────
// TEST 4 — finalize (chạy trực tiếp via child_process)
// ─────────────────────────────────────────────────────────
console.log("\n=== TEST 4: finalize ===");
import { execFileSync } from "node:child_process";
try {
    execFileSync("npx", ["tsx", "finalize.ts", docOut], {
        stdio: "inherit",
        cwd: path.dirname(import.meta.url.replace(/^file:\/\/\//, "").replace(/\//g, "\\")),
    });
    console.log("✓ finalize completed");
}
catch (err) {
    console.warn("⚠ finalize failed (expected if no TOC heading in test doc):", err.message.split("\n")[0]);
}
// ─────────────────────────────────────────────────────────
// SUMMARY
// ─────────────────────────────────────────────────────────
console.log("\n=== KẾT QUẢ ===");
for (const f of fs.readdirSync(OUT_DIR)) {
    const fullPath = path.join(OUT_DIR, f);
    const size = fs.statSync(fullPath).size;
    console.log(`  ${f}  (${(size / 1024).toFixed(1)} KB)`);
}
console.log("\n✓ Test hoàn tất. Mở các file trong test-output/ để kiểm tra.");
