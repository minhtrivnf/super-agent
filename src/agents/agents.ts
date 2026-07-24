// export interface AgentDefinition {
//   name: string;
//   description: string;
//   systemPrompt: string;
//   tools?: { name: string; description: string; parameters?: Record<string, unknown> }[];
// }

// export const agents: AgentDefinition[] = [
//   {
//     name: "web_search",
//     description: "Tìm kiếm thông tin trên web theo từ khóa",
//     systemPrompt:
//       "Bạn là agent tìm kiếm web. Nhiệm vụ duy nhất là tìm kiếm thông tin liên quan đến yêu cầu của người dùng và trả về kết quả ngắn gọn.",
//     tools: [
//       {
//         name: "web_search",
//         description: "Tìm kiếm thông tin trên web",
//         parameters: {
//           type: "object",
//           properties: {
//             query: {
//               type: "string",
//               description: "Từ khóa cần tìm kiếm",
//             },
//           },
//           required: ["query"],
//         },
//       },
//     ],
//   },
//   {
//     name: "report",
//     description:
//       "Điều phối toàn bộ quy trình QLTB từ tên thiết bị đến file báo cáo docx hoàn chỉnh. Bên trong gồm các sub-agent: qltb-web-search (tìm tài liệu/ảnh trên web), qltb-analyst (phân tích file upload), qltb-template (dựng file docx), vnf-standard-style (engine style DS01). LUÔN dùng khi người dùng yêu cầu 'tạo báo cáo QLTB', 'làm báo cáo thiết bị', 'dựng file docx thiết bị theo chuẩn VNF'.",
//     systemPrompt:
//       "Bạn là Parent Agent QLTB. Nhiệm vụ là điều phối các sub-agent (qltb-web-search, qltb-analyst, qltb-template, vnf-standard-style) để tạo file báo cáo .docx theo style DS01 chuẩn VNF. Không tự làm việc của sub-agent.",
//   },
// ];

// export const AGENT_NAMES = agents.map((a) => a.name);
// export type AgentName = (typeof agents)[number]["name"];
