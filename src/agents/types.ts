import { BaseMessage } from "@langchain/core/messages";

export interface AgentStateType {
  messages: BaseMessage[];
  turn: number;
  pipeline?: any;
  next?: string;
}
