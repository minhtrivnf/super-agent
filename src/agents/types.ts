import { BaseMessage } from "@langchain/core/messages";

export interface AgentStateType {
  messages: BaseMessage[];
  turn: number;
  pipeline?: any;
  next?: string;
}

export const AgentState = {
  messages: [] as BaseMessage[],
  turn: 0,
  pipeline: undefined as any,
  next: undefined as string | undefined,
};

export interface SubAgentDefinition {
  name: string;
  description: string;
  systemPrompt: string;
  tools: string[];
}