import { analyzeQueryToSelectTool } from "../llm/llm.js";
import { executeTool } from "../tools/toolExecutor.js";
import { AgentStateType } from "./types.js";
import { AIMessage } from "@langchain/core/messages";

export class WebSearchAgent {
  async execute(query: string): Promise<string> {
    const { toolName, args } = await analyzeQueryToSelectTool(query, "web_search");
    return executeTool(toolName, args);
  }
}

export async function webSearchNode(
  state: AgentStateType
): Promise<Partial<AgentStateType>> {
  const agent = new WebSearchAgent();
  const query = state.messages[state.messages.length - 1]?.content.toString() || "";
  const result = await agent.execute(query);

  return {
    messages: [new AIMessage({ content: result, name: "web_search" })],
  };
}
