import { tavily } from "@tavily/core";
import { synthesizeSearchResults } from "./competitorReport.js";
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import * as fs from "node:fs";
import * as path from "node:path";
import { dirname, join, resolve } from "node:path";
import { execSync } from "node:child_process";
import dotenv from "dotenv";

dotenv.config();

const webSearch = async (query: string): Promise<string> => {
  let finalResult = "";
  try {
    const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY! });

    const searchResult = await tvly.search(query, {
      searchDepth: "advanced",
      maxResults: 8,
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
      searchDepth: "basic",
      maxResults: 5,
      includeImages: true,
    });
    const images = (searchResult.images || []).slice(0, 5);
    if (images.length === 0) return `(image_search: không tìm thấy ảnh cho "${query}")`;
    return `Ảnh tìm thấy cho "${query}":\n${images.map((img: any, i: number) => `${i + 1}. ${img.url}`).join("\n")}`;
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

function parseMarkdownToDocx(rb: any, content: string): void {
  const lines = content.split("\n");
  console.log(`[parseMarkdownToDocx] ${lines.length} lines`);
  let i = 0;
  let paraCount = 0, h1Count = 0, h2Count = 0, bulletCount = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      if (level === 1) { rb.addH1(text); h1Count++; }
      else if (level === 2) { rb.addH2(text); h2Count++; }
      else rb.addH3(text);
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
            .filter((c) => c !== "")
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
  console.log(`[parseMarkdownToDocx] h1=${h1Count} h2=${h2Count} bullets=${bulletCount} paras=${paraCount}`);
}

const ds01BuildDocxTsTool = async (args: any): Promise<string> => {
  const { dossier_path, output_path, headline, footer_text, orientation, width } = args;
  try {
    const { DS01ReportBuilder } = await import("../skill/vnf-standard-style/scripts-ts/ds01_helpers.js");
    const { finalizeDocx } = await import("../skill/vnf-standard-style/scripts-ts/finalize.js");

    const content = await readFile(dossier_path, "utf-8");
    const titleMatch = content.match(/^#\s+(.+)$/m);
    const deviceName = titleMatch ? titleMatch[1].trim() : "Báo cáo kỹ thuật";

    const outPath = output_path || `work/outputs/QLTB-${deviceName.replace(/\s+/g, "-")}.docx`;
    await mkdir(dirname(outPath), { recursive: true });

    const rb = new DS01ReportBuilder({
      outputPath: outPath,
      docCode: "QLTB",
      docTitle: deviceName,
      orientation: orientation || "portrait",
      width: width || "wider",
      headline: headline || "VNF Documentation System",
      footerText: footer_text || "Confidential",
      sourcePath: dossier_path,
    });

    rb.addCoverPage(deviceName, "", "Báo cáo kỹ thuật thiết bị", new Date().toLocaleDateString("vi-VN"), fs.existsSync(LOGO_PATH) ? LOGO_PATH : undefined);
    rb.beginContentSection();
    rb.addH1("Mục lục", false);
    rb.addTocPlaceholder();

    parseMarkdownToDocx(rb, content);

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