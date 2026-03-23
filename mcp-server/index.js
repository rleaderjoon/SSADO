const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { 
  CallToolRequestSchema, 
  ListToolsRequestSchema 
} = require("@modelcontextprotocol/sdk/types.js");
const { z } = require("zod");
const fs = require("fs");
const path = require("path");

// 설정: 자료 저장소 및 일정 파일 경로 (절대 경로로 설정하는 것이 클로드 데스크탑에서 안정적임)
const BASE_DIR = "c:/Users/rlead/Desktop/git/SSAFYToDo";
const MATERIALS_DIR = path.join(BASE_DIR, "materials");
const SCHEDULE_FILE = path.join(BASE_DIR, "src/data/schedule.json");

const server = new Server(
  {
    name: "pds-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// 1. 도구 목록 정의
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "list_materials",
        description: "주입된 학습 자료(옵시디언, 노션 등)의 목록을 확인합니다.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "read_material",
        description: "특정 학습 자료의 본문 내용을 읽습니다.",
        inputSchema: {
          type: "object",
          properties: {
            filename: { type: "string", description: "읽을 파일명" },
          },
          required: ["filename"],
        },
      },
      {
        name: "update_pds_schedule",
        description: "PDS 다이어리 형식(10분 단위)으로 일정을 업데이트합니다.",
        inputSchema: {
          type: "object",
          properties: {
            schedule_data: { 
              type: "object", 
              description: "시간(HH:mm)을 키로 하고 할 일을 값으로 하는 객체. 예: {'08:00': '학습 시작'}" 
            },
            date: { type: "string", description: "날짜 (YYYY-MM-DD)" }
          },
          required: ["schedule_data"],
        },
      },
    ],
  };
});

// 2. 도구 실행 핸들러
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "list_materials": {
        if (!fs.existsSync(MATERIALS_DIR)) fs.mkdirSync(MATERIALS_DIR, { recursive: true });
        const files = fs.readdirSync(MATERIALS_DIR);
        return {
          content: [{ type: "text", text: `자료 목록: ${files.join(", ") || "없음"}` }],
        };
      }

      case "read_material": {
        const filePath = path.join(MATERIALS_DIR, args.filename);
        if (!fs.existsSync(filePath)) throw new Error("파일을 찾을 수 없습니다.");
        const content = fs.readFileSync(filePath, "utf-8");
        return {
          content: [{ type: "text", text: content }],
        };
      }

      case "update_pds_schedule": {
        const currentData = fs.existsSync(SCHEDULE_FILE) 
          ? JSON.parse(fs.readFileSync(SCHEDULE_FILE, "utf-8")) 
          : {};
        
        // 새로운 데이터로 업데이트 (날짜별 관리는 간단하게 키 추가로 구현)
        const updatedData = { ...currentData, ...args.schedule_data };
        fs.writeFileSync(SCHEDULE_FILE, JSON.stringify(updatedData, null, 2));
        
        return {
          content: [{ type: "text", text: "성공적으로 PDS 일정이 업데이트되었습니다. UI에서 확인하세요!" }],
        };
      }

      default:
        throw new Error(`알 수 없는 도구: ${name}`);
    }
  } catch (error) {
    return {
      content: [{ type: "text", text: `오류 발생: ${error.message}` }],
      isError: true,
    };
  }
});

// 3. 서버 실행 (Stdio 기반)
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("PDS MCP 서버가 구동되었습니다.");
}

main().catch((error) => {
  console.error("서버 구동 실패:", error);
  process.exit(1);
});
