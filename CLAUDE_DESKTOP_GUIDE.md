# 클로드 데스크탑(Claude Desktop) 연동 가이드

본 가이드는 Windows용 클로드 데스크탑 앱이 PDS-MCP 프로젝트의 도구를 사용하여 직접 자료를 읽고 일정을 짤 수 있게 설정하는 방법을 안내합니다.

## 1. 사전 준비
- **Node.js**: 시스템에 Node.js가 설치되어 있어야 합니다.
- **클로드 데스크탑**: Windows용 Claude Desktop 앱이 설치되어 있어야 합니다.

## 2. 클로드 데스크탑 설정 파일 수정
클로드 데스크탑의 설정 파일 경로로 이동합니다. 보통 다음 위치에 있습니다:
`%APPDATA%\Claude\claude_desktop_config.json`

해당 파일을 열고 `mcpServers` 항목에 아래 내용을 추가합니다 (경로는 실제 설치 경로에 맞게 수정하세요):

```json
{
  "mcpServers": {
    "pds-mcp-server": {
      "command": "node",
      "args": [
        "c:/Users/rlead/Desktop/git/SSADO/mcp-server/index.js"
      ],
      "env": {
        "NODE_ENV": "production"
      }
    }
  }
}
```

## 3. 연동 확인 및 사용 방법
1. 클로드 데스크탑 앱을 다시 시작합니다.
2. 채팅창 우측 하단의 🔌(플러그) 아이콘을 눌러 `pds-mcp-server`가 활성화되었는지 확인합니다.
3. 다음과 같이 질문해 보세요:
   - "내 학습 자료(materials) 목록을 보여줘."
   - "ai_study_guide.md 내용을 읽고, 오늘 08:00부터 10분 단위로 학습 일정을 짜서 PDS UI에 반영해줘."

## 4. UI 확인
클로드가 일정을 생성하면 브라우저에서 실행 중인 `http://localhost:5173/` 화면의 PDS 그리드에 실시간으로 일정이 나타납니다.

---
모든 작업은 한국어로 지원됩니다. 궁금한 점이 있으면 문의해 주세요!
