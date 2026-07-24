import { tavily } from "@tavily/core";
import { synthesizeSearchResults } from "./competitorReport.js";
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import * as fs from "node:fs";
import * as path from "node:path";
import { dirname, join, resolve } from "node:path";
import { execSync } from "node:child_process";
import dotenv from "dotenv";
import { renderMermaid } from "../skill/vnf-standard-style/scripts-ts/render_mermaid.js";

dotenv.config();

// ---- Image helpers ----

const IMAGE_DIR = path.resolve("images");

function sanitizeFilename(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

function sanitizeMermaidSource(src: string): string {
  // Fix common LLM-generated Mermaid syntax issues:
  // 1. Wrap node labels in double quotes to protect parentheses, commas, and newlines.
  // 2. Convert raw newlines inside labels to <br/>.
  // 3. Diamond nodes {} không cần quote, chỉ rectangular [] và rounded () cần quote
  // Matches flowchart node declarations: A[label] or A(label) or A{label}
  return src
    .split("\n")
    .map((line) => {
      const match = line.match(/^(\s*[A-Za-z0-9_]+\s*)(\[|\(|\{)(.*)(\]|\)|\})\s*$/);
      if (!match) return line;
      const prefix = match[1];
      const open = match[2];
      let label = match[3];
      const close = match[4];
      
      // Xoá quote nếu label đã có
      label = label.replace(/^["']|["']$/g, "");
      
      label = label
        .replace(/\\n/g, "\n")
        .split("\n")
        .map((part) => part.trim())
        .join("<br/>")
        .replace(/"/g, "#quot;");
      
      // Diamond {} không cần quote, [] và () cần quote
      if (open === "{" && close === "}") {
        return `${prefix}${open}${label}${close}`;
      }
      return `${prefix}${open}"${label}"${close}`;
    })
    .join("\n");
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*\*([^*]+)\*\*\*/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .trim();
}

function extensionFromUrl(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    const ext = path.extname(pathname).toLowerCase();
    if (ext === ".jpg" || ext === ".jpeg") return ".jpg";
    if (ext === ".png") return ".png";
    if (ext === ".gif") return ".gif";
    if (ext === ".webp") return ".webp";
    if (ext === ".bmp") return ".bmp";
  } catch { /* ignore */ }
  return ".jpg";
}

async function downloadImage(url: string, destDir: string, prefix: string): Promise<string | null> {
  try {
    await mkdir(destDir, { recursive: true });
    const ext = extensionFromUrl(url);
    const baseName = `${prefix}-${Date.now()}${ext}`;
    const destPath = path.join(destDir, baseName);

    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!response.ok) {
      console.log(`[downloadImage] failed ${url}: ${response.status}`);
      return null;
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length < 100) {
      console.log(`[downloadImage] too small ${url}: ${buffer.length} bytes`);
      return null;
    }
    await writeFile(destPath, buffer);
    console.log(`[downloadImage] saved ${destPath} (${buffer.length} bytes)`);
    return destPath;
  } catch (err: any) {
    console.log(`[downloadImage] error ${url}: ${err.message}`);
    return null;
  }
}

async function resolveImagePath(rawPathOrUrl: string, prefix: string): Promise<string | null> {
  const trimmed = rawPathOrUrl.trim();
  if (!trimmed) return null;

  // Already a local file path that exists
  if (!/^https?:\/\//i.test(trimmed)) {
    if (fs.existsSync(trimmed)) return trimmed;
    const resolved = path.resolve(trimmed);
    if (fs.existsSync(resolved)) return resolved;
    return null;
  }

  // URL: download
  return downloadImage(trimmed, IMAGE_DIR, prefix);
}

const webSearch = async (query: string): Promise<string> => {
  let finalResult = "";
  try {
    const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY! });

    const searchResult = await tvly.search(query, {
      searchDepth: "advanced",
      maxResults: 40,
    });
    const urls = searchResult.results.map((r: any) => r.url);
    const extracted = await tvly.extract(urls);

    const rawContent = extracted.results
      .map((r: any) => `Nguồn: ${r.url}\n${r.rawContent}`)
      .join("\n\n---\n\n");
    finalResult = await synthesizeSearchResults(rawContent, `Tìm kiếm về: ${query}`);
  } catch (e) {
    console.log("Error web_search", e);
  }
  return `Kết quả nghiên cứu :\n${finalResult}`;
};

const readFileTool = async (path: string): Promise<string> => {
  try {
    const content = await readFile(path, "utf-8");
    return `Nội dung file ${path}:\n${content}`;
  } catch (err: any) {
    return `Lỗi đọc file ${path}: ${err.message}`;
  }
};

const writeFileTool = async (path: string, content: string): Promise<string> => {
  try {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content, "utf-8");
    return `Đã ghi file thành công: ${path} (${content.length} ký tự)`;
  } catch (err: any) {
    return `Lỗi ghi file ${path}: ${err.message}`;
  }
};

const pdfReadingTool = async (path: string): Promise<string> => {
  return `(pdf_reading chưa implement) ${path}`;
};

const docxTool = async (path: string): Promise<string> => {
  return `(docx chưa implement) ${path}`;
};

const xlsxTool = async (path: string): Promise<string> => {
  return `(xlsx chưa implement) ${path}`;
};

const pptxTool = async (path: string): Promise<string> => {
  return `(pptx chưa implement) ${path}`;
};

const viewTool = async (path: string): Promise<string> => {
  return `(view chưa implement) ${path}`;
};

const imageSearchTool = async (query: string): Promise<string> => {
  try {
    const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY! });
    const searchResult = await tvly.search(query, {
      searchDepth: "advanced",
      maxResults: 10,
      includeImages: true,
    });
    const imageUrls: string[] = (searchResult.images || []).slice(0, 5).map((img: any) => typeof img === "string" ? img : img.url);
    if (imageUrls.length === 0) return `(image_search: không tìm thấy ảnh cho "${query}")`;

    const downloaded: string[] = [];
    for (let i = 0; i < imageUrls.length; i++) {
      const local = await resolveImagePath(imageUrls[i], sanitizeFilename(query) || "img");
      if (local) downloaded.push(local);
    }
    if (downloaded.length === 0) return `(image_search: tìm thấy ${imageUrls.length} URL nhưng tải về thất bại cho "${query}")`;

    return `Ảnh tìm thấy và đã tải về cho "${query}":\n${downloaded.map((p, i) => `${i + 1}. ${p}`).join("\n")}`;
  } catch (err: any) {
    return `Lỗi image_search: ${err.message}`;
  }
};

const bashTool = async (command: string): Promise<string> => {
  const isWindows = process.platform === "win32";
  try {
    let finalCommand = command;
    if (isWindows) {
      // Map các lệnh Unix phổ biến sang PowerShell
      const trimmed = command.trim();
      if (trimmed === "ls") {
        finalCommand = "Get-ChildItem";
      } else if (trimmed.startsWith("ls ")) {
        finalCommand = trimmed.replace(/^ls\b/, "Get-ChildItem");
      } else if (trimmed.startsWith("cat ")) {
        finalCommand = trimmed.replace(/^cat\b/, "Get-Content");
      } else if (trimmed.startsWith("rm ")) {
        finalCommand = trimmed.replace(/^rm\b/, "Remove-Item");
      } else if (trimmed.startsWith("mkdir ")) {
        finalCommand = trimmed.replace(/^mkdir\b/, "New-Item -ItemType Directory");
      } else if (trimmed.startsWith("cp ")) {
        finalCommand = trimmed.replace(/^cp\b/, "Copy-Item");
      } else if (trimmed.startsWith("mv ")) {
        finalCommand = trimmed.replace(/^mv\b/, "Move-Item");
      }
      finalCommand = `powershell -Command "${finalCommand.replace(/"/g, '\\"')}"`;
    }
    const result = execSync(finalCommand, { encoding: 'utf-8', maxBuffer: 1024 * 1024 * 10 });
    return `Kết quả bash:\n${result}`;
  } catch (err: any) {
    return `Lỗi bash: ${err.message}`;
  }
};

const LOGO_PATH = path.resolve("src/skill/vnf-standard-style/assets/logo-vnf.png");

async function parseMarkdownToDocx(rb: any, content: string, deviceName: string): Promise<void> {
  const lines = content.split("\n");
  console.log(`[parseMarkdownToDocx] ${lines.length} lines`);
  let i = 0;
  let paraCount = 0, h1Count = 0, h2Count = 0, bulletCount = 0, figureCount = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      if (level === 1) { rb.addH1(text); h1Count++; }
      else if (level === 2) { rb.addH2(text); h2Count++; }
      else if (level === 3) { rb.addH3(text); }
      else { 
        // Heading cấp 4+ → treat như paragraph bold
        rb.addBullet(`**${text}**`);
        bulletCount++;
      }
      i++;
      continue;
    }

    if (line === "" || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      i++;
      continue;
    }

    if (line.startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const rows = tableLines
        .filter((l) => !/^\|[-:\s|]+\|$/.test(l))
        .map((l) =>
          l
            .split("|")
            .slice(1, -1)
            .map((c) => c.trim())
        )
        .filter((r) => r.length > 0);
      if (rows.length >= 2) rb.addTable(rows[0], rows.slice(1));
      else if (rows.length === 1) rb.addPara(rows[0].join(" | "));
      continue;
    }

    if (line.startsWith(">")) {
      const noteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        noteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      rb.addNote(noteLines.join(" "));
      continue;
    }

    // Markdown image: ![alt](path-or-url) — optionally followed by italic source line
    const imageMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)\s*(\*[^*]+\*)?/);
    if (imageMatch) {
      const alt = imageMatch[1].trim();
      const rawPath = imageMatch[2].trim();
      const sourceNote = imageMatch[3] ? imageMatch[3].replace(/^\*|\*$/g, "").trim() : "";
      const localPath = await resolveImagePath(rawPath, sanitizeFilename(alt || "figure"));
      if (localPath && fs.existsSync(localPath)) {
        rb.addFigure(localPath, alt || "Hình minh họa");
        if (sourceNote) rb.addNote(`Nguồn: ${sourceNote}`);
        figureCount++;
      } else {
        rb.addNote(`[Không thể tải/chèn ảnh: ${rawPath}]`);
      }
      i++;
      // skip a following italic source line if it was on its own line
      while (i < lines.length && lines[i].trim().startsWith("*") && lines[i].trim().endsWith("*")) {
        i++;
      }
      continue;
    }

    // Mermaid diagram block
    if (line.startsWith("```mermaid")) {
      const blockLines: string[] = [];
      i++; // skip opening fence
      while (i < lines.length && lines[i].trim() !== "```") {
        blockLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing fence

      const mermaidSrc = blockLines.join("\n").trim();
      if (mermaidSrc) {
        try {
          console.log(`[Mermaid] Rendering diagram...`);
          const diagramDir = path.resolve("work", "images", "diagrams");
          await mkdir(diagramDir, { recursive: true });
          const safeName = sanitizeFilename(deviceName || "diagram") + `-${Date.now()}.png`;
          const outPng = path.join(diagramDir, safeName);

          const sanitizedSrc = sanitizeMermaidSource(mermaidSrc);
          console.log(`[Mermaid] Source (sanitized):\n${sanitizedSrc.slice(0, 200)}...`);
          const renderedPng = renderMermaid(sanitizedSrc, outPng);
          console.log(`[Mermaid] Success: ${renderedPng}`);

          if (fs.existsSync(renderedPng)) {
            rb.addFigure(renderedPng, "Hình — Sơ đồ quy trình");
            figureCount++;
          } else {
            console.log(`[Mermaid] Output file not found: ${renderedPng}`);
            rb.addNote("[Không render được sơ đồ Mermaid]");
          }
        } catch (err: any) {
          console.log(`[Mermaid render error] ${err.message}`);
          console.log(`[Mermaid] Stack: ${err.stack}`);
          rb.addNote(`[Lỗi render sơ đồ Mermaid: ${err.message}]`);
        }
      }
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const text = line.replace(/^[-*]\s*/, "").trim();
      const boldPrefixMatch = text.match(/^\*\*(.+?)\*\*:\s*(.*)$/);
      if (boldPrefixMatch) rb.addBullet(boldPrefixMatch[2], boldPrefixMatch[1]);
      else rb.addBullet(text);
      bulletCount++;
      i++;
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const text = line.replace(/^\d+\.\s*/, "").trim();
      rb.addBullet(text);
      bulletCount++;
      i++;
      continue;
    }

    const calloutMatch = line.match(/^\*\*(.+?)\*\*:\s*(.+)$/);
    if (calloutMatch) {
      rb.addCalloutBox(calloutMatch[2], calloutMatch[1]);
      i++;
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== "" && !/^#{1,3}\s+/.test(lines[i]) && !/^\|/.test(lines[i]) && !/^[-*]>\d+\.\s+/.test(lines[i])) {
      paraLines.push(lines[i].trim());
      i++;
    }
    rb.addPara(paraLines.join(" "));
    paraCount++;
  }
  console.log(`[parseMarkdownToDocx] h1=${h1Count} h2=${h2Count} bullets=${bulletCount} paras=${paraCount} figures=${figureCount}`);
}

const ds01BuildDocxTsTool = async (args: any): Promise<string> => {
  const { dossier_path, output_path, headline, footer_text, orientation, width } = args;
  try {
    const { DS01ReportBuilder } = await import("../skill/vnf-standard-style/scripts-ts/ds01_helpers.js");
    const { finalizeDocx } = await import("../skill/vnf-standard-style/scripts-ts/finalize.js");

    const content = await readFile(dossier_path, "utf-8");
    const titleMatch = content.match(/^#\s+(.+)$/m);
    const rawDeviceName = titleMatch ? titleMatch[1].trim() : "Báo cáo kỹ thuật";
    const deviceName = stripInlineMarkdown(rawDeviceName);

    // Split "Hồ sơ nội dung — Máy bơm..." into cover title lines
    let coverTitle1 = deviceName;
    let coverTitle2 = "";
    const emDashParts = deviceName.split(/\s*—\s*/);
    if (emDashParts.length >= 2) {
      coverTitle1 = emDashParts[0].trim();
      coverTitle2 = emDashParts.slice(1).join(" — ").trim();
    }

    const outPath = output_path || `work/outputs/QLTB-${deviceName.replace(/\s+/g, "-")}.docx`;
    await mkdir(dirname(outPath), { recursive: true });

    const rb = new DS01ReportBuilder({
      outputPath: outPath,
      docCode: "QLTB",
      docTitle: coverTitle2 || deviceName,
      orientation: orientation || "portrait",
      width: width || "wider",
      headline: headline || "VNF Documentation System",
      footerText: footer_text ?? "",
      sourcePath: dossier_path,
    });

    rb.addCoverPage(coverTitle1, coverTitle2, "Báo cáo kỹ thuật thiết bị", new Date().toLocaleDateString("vi-VN"), fs.existsSync(LOGO_PATH) ? LOGO_PATH : undefined);
    rb.beginContentSection();
    rb.addH1("Mục lục", false);
    rb.addTocPlaceholder();

    await parseMarkdownToDocx(rb, content, deviceName);

    await rb.save();
    await finalizeDocx(resolve(outPath));

    return `Đã tạo file Word thành công: ${outPath}`;
  } catch (err: any) {
    return `Lỗi ds01_build_docx_ts: ${err.message}`;
  }
};

// Xóa ds01BuildDocxTool (Python)

export const executeTool = async (toolName: string, args: any): Promise<string> => {
  switch (toolName) {
    case "web_search":
      return await webSearch(args.query);
    case "read_file":
      return await readFileTool(args.path);
    case "write_file":
      return await writeFileTool(args.path, args.content);
    case "pdf_reading":
      return await pdfReadingTool(args.path);
    case "docx":
      return await docxTool(args.path);
    case "xlsx":
      return await xlsxTool(args.path);
    case "pptx":
      return await pptxTool(args.path);
    case "view":
      return await viewTool(args.path);
    case "image_search":
      return await imageSearchTool(args.query);
    case "bash_tool":
      return await bashTool(args.command);
    case "ds01_build_docx_ts":
      return await ds01BuildDocxTsTool(args);
    default:
      throw new Error(`Tool "${toolName}" chưa được implement.`);
  }
};