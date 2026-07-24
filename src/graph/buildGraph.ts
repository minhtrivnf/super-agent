import "dotenv/config";
import { StateGraph, START, Annotation } from "@langchain/langgraph";
import { supervisorNode } from "../agents/supervisor.js";
import { webSearchNode, simpleWebSearchNode } from "../agents/subagents/web_search.js";
import { fileAnalystNode } from "../agents/subagents/file_analyst.js";
import { templateNode } from "../agents/subagents/template.js";
import { vnfStyleNode } from "../agents/subagents/vnf_style.js";
import { qaNode } from "../agents/subagents/qa.js";
import { reportNode, routeQltbNext } from "../agents/parents/qltb/orchestrator.js";

const State = Annotation.Root({
  messages: Annotation<any[]>({
    reducer: (x, y) => {
      const merged = [...(x || []), ...(y || [])];
      // Giữ tối đa 10 tin nhắn gần nhất, truncate nội dung dài
      return merged.slice(-10).map((m: any) => {
        if (typeof m?.content === "string" && m.content.length > 2000) {
          return { ...m, content: m.content.slice(0, 2000) + "\n..." };
        }
        return m;
      });
    },
    default: () => [],
  }),
  turn: Annotation<number>({ reducer: (x, y) => y ?? x, default: () => 0 }),
  pipeline: Annotation<any>({
    reducer: (x, y) => {
      if (!y) return x;
      if (!x) return y;
      const merged = { ...x, ...y };
      if (x.state && y.state) {
        merged.state = { ...x.state, ...y.state };
        if (x.state.history && y.state.history) {
          merged.state.history = [...x.state.history, ...y.state.history];
        }
        if (x.state.completed && y.state.completed) {
          merged.state.completed = Array.from(new Set([...x.state.completed, ...y.state.completed]));
        }
      }
      return merged;
    },
    default: () => undefined,
  }),
  next: Annotation<string | undefined>({ reducer: (x, y) => y ?? x, default: () => undefined }),
});

const TOP_NODES = new Set(["web_search", "report"]);

function routeNext(state: any): string {
  return TOP_NODES.has(state.next) ? state.next : "__end__";
}

export function buildGraph() {
  const workflow = new StateGraph(State)
    .addNode("supervisor", supervisorNode)
    .addNode("web_search", simpleWebSearchNode)
    .addNode("report", reportNode)
    .addNode("web_search_agent", webSearchNode)
    .addNode("file_analyst", fileAnalystNode)
    .addNode("template", templateNode)
    .addNode("vnf_style", vnfStyleNode)
    .addNode("qa", qaNode)
    .addEdge(START, "supervisor")
    .addConditionalEdges("supervisor", routeNext)
    .addConditionalEdges("report", routeQltbNext)
    .addEdge("web_search", "supervisor")
    .addEdge("web_search_agent", "report")
    .addEdge("file_analyst", "report")
    .addEdge("template", "report")
    .addEdge("vnf_style", "report")
    .addEdge("qa", "report");

  return workflow.compile();
}
