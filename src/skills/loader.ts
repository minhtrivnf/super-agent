import fs from "node:fs";
import path from "node:path";

const SKILL_ROOT = path.resolve(process.cwd(), "src", "skill");

export function loadSkillRef(skillPath: string): string {
  const fullPath = path.join(SKILL_ROOT, skillPath);
  try {
    if (fs.existsSync(fullPath)) {
      return fs.readFileSync(fullPath, "utf-8");
    }
  } catch (err: any) {
    return `(không đọc được ${skillPath}: ${err.message})`;
  }
  return `(không tìm thấy ${skillPath})`;
}
