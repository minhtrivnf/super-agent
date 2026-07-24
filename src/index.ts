import "dotenv/config";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { HumanMessage } from "@langchain/core/messages";
import { buildGraph } from "./graph/buildGraph.js";

function printMessages(messages: any[]) {
  const seen = new Set<string>();

  for (const msg of messages) {
    const name = "name" in msg && msg.name ? ` (${msg.name})` : "";
    const text = String(msg.content ?? "");
    if (!text.trim()) continue;

    const normalized = text.replace(/\s+/g, " ").trim();
    const fingerprint = `${name}:${normalized}`;
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);

    if (text.includes("CẦN XÁC NHẬN")) {
      const question = text.replace(/CẦN XÁC NHẬN:?\s*/i, "");
      console.log(`\n❓ Yêu cầu làm rõ${name}:\n${question}`);
    } else if (name.includes("Supervisor")) {
      const cleaned = text.replace(/^Supervisor chọn\s*/, "→ ");
      console.log(`\n${cleaned}`);
    } else if (name.includes("report")) {
      const cleaned = text.replace(/^\[report\]\s*/, "").replace(/^Supervisor chọn\s*/, "→ ");
      if (!cleaned || cleaned.startsWith("[report]")) continue;

      const preview = cleaned.length > 600 ? `${cleaned.slice(0, 600).trimEnd()}…` : cleaned;
      console.log(`\n${preview}`);
    } else if (text.length > 300) {
      console.log(`\n${text.slice(0, 300)}...`);
    } else {
      console.log(`\n${text}`);
    }
  }
}

async function main() {
  const graph = buildGraph();
  const rl = readline.createInterface({ input, output });

  console.log("\n🤖 Super Agent CLI");
  console.log("Gõ câu hỏi / yêu cầu, hoặc 'exit' để thoát.\n");

  const history: any[] = [];
  let pipeline: any = undefined;

  for await (const line of rl) {
    const userInput = line.trim();
    if (!userInput) continue;
    if (["exit", "quit", "q", "thoát"].includes(userInput.toLowerCase())) {
      console.log("Tạm biệt!");
      break;
    }

    const beforeCount = history.length;
    history.push(new HumanMessage({ content: userInput }));

    console.log(`\n▶ ${userInput.slice(0, 60)}...`);

    const result = await graph.invoke(
      { messages: history, turn: 0, pipeline: pipeline ?? { state: { currentTask: userInput } } },
      { recursionLimit: 30 }
    );

    console.log(`\n✅ Hoàn tất.`);

    history.length = 0;
    history.push(...result.messages);
    // preserve pipeline cross-invoke, clear when done
    pipeline = result.pipeline?.pendingQuestion ? result.pipeline : undefined;

    printMessages(result.messages.slice(beforeCount));

    if (pipeline?.pendingQuestion) {
      console.log(`\n❓ [CLI] Đang chờ bạn trả lời câu hỏi trên.`);
    }
  }

  rl.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
