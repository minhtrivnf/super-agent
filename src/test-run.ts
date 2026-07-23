import "dotenv/config";
import { HumanMessage, BaseMessage } from "@langchain/core/messages";
import { buildGraph } from "./graph/buildGraph.js";

async function main() {
  const graph = buildGraph();
  const history: BaseMessage[] = [];

  history.push(new HumanMessage({
    content: "Tạo báo cáo QLTB cho Máy bơm chìm nước thải – Ebara DWO 200, file đính kèm D:\\VNF\\super-agent\\test-pump.md"
  }));

  const result = await graph.invoke(
    { messages: history, turn: 0, pipeline: undefined },
    { recursionLimit: 30 }
  );

  for (const msg of result.messages) {
    const name = "name" in msg && msg.name ? ` (${msg.name})` : "";
    console.log(`\n${msg._getType()}${name}:\n${msg.content}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
