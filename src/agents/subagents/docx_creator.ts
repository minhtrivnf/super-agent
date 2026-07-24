import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { VnfStyleAgent } from "./vnf_style.js";

//Tìm file vừa tạo
async function findLatestFinalDossier(): Promise<string | null> {
  try {
    const files = await readdir("work");
    const dossiers = files
      .filter((f) => f.startsWith("dossier-") && f.endsWith(".md"))
      .map((f) => join("work", f));
    if (dossiers.length === 0) return null;
    const withMtime = await Promise.all(
      dossiers.map(async (p) => ({ path: p, mtime: (await stat(p)).mtime.getTime() }))
    );
    withMtime.sort((a, b) => b.mtime - a.mtime);
    return withMtime[0].path;
  } catch {
    return null;
  }
}

function generateOutputName(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const ts = now.getTime();
  return `work/outputs/report-${date}-${ts}.docx`;
}

export async function docxCreatorNode(state: any) {
  const dossierPath = await findLatestFinalDossier();
  if (!dossierPath) {
    return {
      messages: [{
        content: "(docx_creator) Không tìm thấy dossier để tạo file Word.",
        name: "docx_creator",
        _getType: () => "ai",
      }],
      pipeline: state.pipeline,
    };
  }

  const outputPath = generateOutputName();
  const task = `Tạo file Word DS01 từ hồ sơ: ${dossierPath}. Output: ${outputPath}`;
  const result = await VnfStyleAgent.execute(task);

  const existingHistory = Array.isArray(state.pipeline?.state?.history)
    ? state.pipeline.state.history
    : [];

  return {
    messages: [{
      content: result,
      name: "docx_creator",
      _getType: () => "ai",
    }],
    pipeline: state.pipeline
      ? {
          ...state.pipeline,
          state: {
            ...state.pipeline.state,
            history: [...existingHistory, { agent: "docx_creator", result }],
          },
        }
      : undefined,
  };
}
