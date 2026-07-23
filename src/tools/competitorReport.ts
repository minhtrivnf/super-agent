import { callLLM } from "../llm/llm.js";

const systemPrompt = `Bạn là chuyên viên tổng hợp thông tin. Nhiệm vụ: nhận kết quả tìm kiếm từ Tavily (web), phân tích, lọc dữ liệu nhiễu, và tổng hợp thành báo cáo có cấu trúc.

Yêu cầu:
- Chỉ dùng dữ liệu từ kết quả tìm kiếm, không bịa thông tin
- Nếu thiếu mục nào, ghi "Chưa có dữ liệu" — không tự suy luận
- Ưu tiên thông tin mới nhất (chú ý ngày tháng nếu có)
- Kết quả dạng markdown, rõ ràng, dễ đọc
- Giữ nguyên các URL nguồn ở cuối mỗi mục`;

export const synthesizeSearchResults = async (
  result: string,
  context?: string
): Promise<string> => {
  const contextNote = context
    ? `\n\nNgữ cảnh / yêu cầu đặc thù: ${context}`
    : "";
  const prompt = `Dưới đây là kết quả tìm kiếm từ web (Tavily). Hãy tổng hợp thành báo cáo có cấu trúc, loại bỏ nhiễu, giữ lại thông tin quan trọng nhất.${contextNote}

--- KẾT QUẢ TÌM KIẾM ---
${result}
--- KẾT THÚC ---`;

  const content = await callLLM(systemPrompt, prompt);
  return content;
};
