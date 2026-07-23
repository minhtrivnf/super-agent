export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: {
      type: "object";
      properties: Record<string, any>;
      required: string[];
    };
  };
}

export const tools: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "web_search",
      description: "Tìm kiếm thông tin trên web theo từ khóa",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Từ khóa cần tìm kiếm",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Đọc nội dung file từ ổ cứng (UTF-8). Dùng khi ngườI dùng cung cấp đường dẫn file.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Đường dẫn tuyệt đối đến file cần đọc",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description: "Ghi nội dung ra file (ghi đè nếu đã tồn tại). Dùng để lưu dossier, báo cáo, output.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Đường dẫn tuyệt đối file đầu ra",
          },
          content: {
            type: "string",
            description: "Nội dung cần ghi",
          },
        },
        required: ["path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "pdf_reading",
      description: "Đọc nội dung file PDF (trích xuất text từ mỗi trang).",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Đường dẫn tuyệt đối đến file PDF",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "docx",
      description: "Đọc nội dung file Word (.docx) — trích xuất text, bảng, heading.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Đường dẫn tuyệt đối đến file .docx",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "xlsx",
      description: "Đọc nội dung file Excel (.xlsx) — trích xuất sheet, bảng, dữ liệu.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Đường dẫn tuyệt đối đến file .xlsx",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "pptx",
      description: "Đọc nội dung file PowerPoint (.pptx) — trích xuất slide, text, bảng.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Đường dẫn tuyệt đối đến file .pptx",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "view",
      description: "Xem trước ảnh hoặc file (trả về đường dẫn file ảnh tạm để hiển thị).",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Đường dẫn tuyệt đối đến file ảnh hoặc file",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "image_search",
      description: "Tìm kiếm hình ảnh thiết bị/công nghệ trên web theo từ khóa.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Từ khóa tìm kiếm hình ảnh",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "bash_tool",
      description: "Chạy lệnh bash (PowerShell trên Windows) — dùng để xử lý file, tải ảnh, chạy script Python.",
      parameters: {
        type: "object",
        properties: {
          command: {
            type: "string",
            description: "Lệnh bash/PowerShell để chạy",
          },
        },
        required: ["command"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "ds01_build_docx_ts",
      description: "Tạo file Word theo chuẩn DS01 từ hồ sơ markdown, dùng TypeScript DS01ReportBuilder.",
      parameters: {
        type: "object",
        properties: {
          dossier_path: {
            type: "string",
            description: "Đường dẫn đến file hồ sơ markdown đầu vào",
          },
          output_path: {
            type: "string",
            description: "Đường dẫn file Word đầu ra",
          },
          headline: {
            type: "string",
            description: "Headline trên cover (mặc định: 'VNF Documentation System')",
          },
          footer_text: {
            type: "string",
            description: "Footer text (mặc định: 'Confidential')",
          },
          orientation: {
            type: "string",
            description: "Orientation: portrait/landscape (mặc định: portrait)",
          },
          width: {
            type: "string",
            description: "Width level: wide/wider/widest (mặc định: wider)",
          },
        },
        required: ["dossier_path", "output_path"],
      },
    },
  },
];

export function getTools(names: string[]): ToolDefinition[] {
  return tools.filter((t) => names.includes(t.function.name));
}

export function toolDescriptions(names: string[]): string {
  return getTools(names)
    .map(
      (t) =>
        `- ${t.function.name}: ${t.function.description} (params: ${Object.keys(
          t.function.parameters.properties
        ).join(", ")})`
    )
    .join("\n");
}