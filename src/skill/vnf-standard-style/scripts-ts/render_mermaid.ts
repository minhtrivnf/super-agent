/**
 * Render Mermaid diagrams to PNG in the DS01 palette.
 * TypeScript port of render_mermaid.py — same CLI-based approach via mmdc.
 *
 * Usage:
 *   import { mermaidFlow, renderMermaid } from "./render_mermaid.js";
 *   const src = mermaidFlow(["Thu hoạch", "Rửa", "Sấy", "Nghiền", "Đóng gói"], "LR");
 *   renderMermaid(src, "fig_process.png");
 */
import { execFileSync, execSync, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const NAVY = "#21439A";
const GOLD = "#C5940A";
const DARK = "#1B2A4A";
const GREY = "#888888";
const LIGHT = "#4A6FA5";

const DS01_INIT =
  `%%{init: {"theme":"base","themeVariables":{` +
  `"primaryColor":"${NAVY}","primaryTextColor":"#FFFFFF","primaryBorderColor":"${GOLD}",` +
  `"lineColor":"${GREY}","tertiaryColor":"#EEF2FF","secondaryColor":"${LIGHT}",` +
  `"fontFamily":"DejaVu Sans","fontSize":"16px"}}}%%`;

function findMmdc(): string | null {
  const envPath = process.env["MERMAID_CLI"];
  if (envPath && fs.existsSync(envPath)) return envPath;

  const isWin = process.platform === "win32";
  const binDir = path.resolve("node_modules", ".bin");
  const candidates = isWin
    ? [path.join(binDir, "mmdc.cmd"), path.join(binDir, "mmdc")]
    : [path.join(binDir, "mmdc"), path.join(binDir, "mmdc.cmd")];

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }

  const cmd = isWin ? "where" : "which";
  const result = spawnSync(cmd, ["mmdc"], { encoding: "utf8" });
  if (result.status === 0 && result.stdout.trim()) {
    return result.stdout.trim().split("\n")[0].trim();
  }
  return null;
}

function findBrowser(): string | null {
  const envPath = process.env["PUPPETEER_EXECUTABLE_PATH"];
  if (envPath && fs.existsSync(envPath)) return envPath;

  const candidates = [
    "chromium", "chromium-browser", "google-chrome",
    "google-chrome-stable", "chrome",
    // Windows locations
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ];

  for (const name of candidates) {
    if (path.isAbsolute(name)) {
      if (fs.existsSync(name)) return name;
    } else {
      const result = spawnSync(process.platform === "win32" ? "where" : "which", [name], { encoding: "utf8" });
      if (result.status === 0 && result.stdout.trim()) return result.stdout.trim().split("\n")[0].trim();
    }
  }

  // Puppeteer cache
  const homeDir = os.homedir();
  const puppeteerBases = [
    path.join(homeDir, ".cache", "puppeteer"),
    "/root/.cache/puppeteer",
  ];
  const execNames = process.platform === "win32"
    ? ["chrome.exe", "chrome-headless-shell.exe"]
    : ["chrome", "chrome-headless-shell"];

  for (const base of puppeteerBases) {
    if (!fs.existsSync(base)) continue;
    for (const kind of ["chrome-headless-shell", "chrome"]) {
      const root = path.join(base, kind);
      if (!fs.existsSync(root)) continue;
      const found = walkForExecutable(root, execNames);
      if (found) return found;
    }
  }
  return null;
}

function walkForExecutable(dir: string, names: string[]): string | null {
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const res = walkForExecutable(full, names);
        if (res) return res;
      } else if (names.includes(entry.name)) {
        try { fs.accessSync(full, fs.constants.X_OK); return full; } catch { /* skip */ }
      }
    }
  } catch { /* ignore unreadable dirs */ }
  return null;
}

function escape(label: string): string {
  // Mermaid flowchart labels cannot safely contain unescaped double quotes.
  // Replace double quotes with single quotes to avoid parse errors.
  const safe = String(label).replace(/"/g, "'").trim();
  return '"' + safe + '"';
}

/**
 * Build Mermaid flowchart source from the full list of steps.
 * Never truncate or drop a step.
 */
export function mermaidFlow(
  steps: string[],
  direction: "LR" | "TD" | "TB" | string = "LR",
  decisions?: Record<number, Array<[string, number | null]>>,
): string {
  if (!steps.length) throw new Error("mermaidFlow needs at least one step");
  const dir = ["TD", "TB", "V", "VERTICAL"].includes(String(direction).toUpperCase()) ? "TD" : "LR";
  const ids = steps.map((_, i) => `S${i}`);
  const lines = [DS01_INIT, `flowchart ${dir}`];
  steps.forEach((label, i) => lines.push(`  ${ids[i]}[${escape(label)}]`));
  for (let i = 0; i < steps.length - 1; i++) lines.push(`  ${ids[i]} --> ${ids[i + 1]}`);
  if (decisions) {
    for (const [idxStr, branches] of Object.entries(decisions)) {
      const idx = Number(idxStr);
      for (const [label, target] of branches) {
        if (target === null) continue;
        lines.push(`  ${ids[idx]} -->|${escape(label)}| ${ids[target]}`);
      }
    }
  }
  return lines.join("\n");
}

/**
 * Render Mermaid source to a PNG via mmdc. Returns the output path.
 * Throws if mmdc or a browser is not found.
 */
export function renderMermaid(
  mermaidSrc: string,
  outPng: string,
  scale = 3,
  background = "white",
): string {
  const mmdcPath = findMmdc();
  if (!mmdcPath) {
    throw new Error("mermaid CLI not found. Install with: pnpm add -D @mermaid-js/mermaid-cli");
  }

  const browser = findBrowser();
  if (!browser) {
    throw new Error(
      "No Chrome/Chromium for Puppeteer. Set PUPPETEER_EXECUTABLE_PATH to a chrome binary, or install Chrome.",
    );
  }

  const td = fs.mkdtempSync(path.join(os.tmpdir(), "mermaid-"));
  try {
    const mmdFile = path.join(td, "diagram.mmd");
    const cfgFile = path.join(td, "puppeteer.json");
    fs.writeFileSync(mmdFile, mermaidSrc, "utf8");
    fs.writeFileSync(cfgFile, JSON.stringify({
      executablePath: browser,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"],
    }), "utf8");

    // Windows .cmd wrappers cannot be spawned directly via execFileSync —
    // use execSync with shell: true instead.
    const cmd = process.platform === "win32"
      ? `"${mmdcPath}" -i "${mmdFile}" -o "${outPng}" -b ${background} -s ${scale} -p "${cfgFile}"`
      : `"${mmdcPath}" -i "${mmdFile}" -o "${outPng}" -b ${background} -s ${scale} -p "${cfgFile}"`;
    const shellPath = process.platform === "win32" ? "cmd.exe" : "/bin/sh";
    const execOpts: import("node:child_process").ExecSyncOptionsWithStringEncoding = {
      timeout: 180_000,
      encoding: "utf8",
      shell: shellPath,
      env: { ...process.env, PUPPETEER_EXECUTABLE_PATH: browser },
    };
    execSync(cmd, execOpts);

    if (!fs.existsSync(outPng)) throw new Error("mmdc ran but output PNG not found");
  } finally {
    fs.rmSync(td, { recursive: true, force: true });
  }
  return outPng;
}

// CLI entry-point
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.url.replace("file:///", ""))) {
  const src = mermaidFlow(["Thu hoạch", "Rửa", "Sấy", "Nghiền", "Đóng gói"], "LR");
  console.log(renderMermaid(src, "mermaid_test.png"));
}
