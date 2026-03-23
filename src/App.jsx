import React, { useState } from 'react';
import './App.css';

const App = () => {
  const [materials, setMaterials] = useState([
    { id: 1, name: 'AI 학습 방법론 (Obsidian)', type: 'markdown' },
    { id: 2, name: '2024 머신러닝 강의 (Notion)', type: 'link' }
  ]);
  const [tasks, setTasks] = useState({}); 
  const [isGenerating, setIsGenerating] = useState(false);

  const hours = Array.from({ length: 14 }, (_, i) => i + 8); // 8 AM to 9 PM
  const intervals = ['00', '10', '20', '30', '40', '50'];

  // 1초마다 schedule.json 파일 상태를 확인 (Vite 개발 서버 환경 시뮬레이션)
  useEffect(() => {
    const fetchSchedule = async () => {
      try {
        // 실제 운영 시에는 로컬 서버나 API를 통해 데이터를 가져옵니다.
        // 여기서는 src/data/schedule.json의 변화를 감지하기 위해 fetch를 시도합니다.
        const response = await fetch('/src/data/schedule.json');
        if (response.ok) {
          const data = await response.json();
          setTasks(data);
        }
      } catch (e) {
        console.log("No schedule yet or error loading.");
      }
    };

    const intervalId = setInterval(fetchSchedule, 2000);
    return () => clearInterval(intervalId);
  }, []);

  return (
    <div className="app-container">
      {/* Sidebar: Materials Ingestion */}
      <aside className="sidebar">
        <header className="header">
          <h1>PDS-MCP</h1>
        </header>

        <section>
          <p className="section-title">자료 주입 (NotebookLM)</p>
          <div className="material-drop-zone glass-morphism">
            <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>자료를 드래그하거나 클릭하여 추가</p>
          </div>
          <div className="material-list" style={{ marginTop: '20px' }}>
            {materials.map(m => (
              <div key={m.id} className="material-item glass-morphism" style={{ padding: '10px', marginBottom: '12px', fontSize: '0.85rem' }}>
                📄 {m.name}
              </div>
            ))}
          </div>
        </section>
      </aside>

      {/* Main Content: PDS Weekly View */}
      <main className="main-content">
        <div className="pds-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <div>
            <h2 style={{ fontSize: '1.8rem', fontWeight: 600 }}>오늘의 일정 (Weekly View)</h2>
            <p style={{ color: 'var(--text-dim)' }}>PLAN · DO · SEE 를 바탕으로 하루를 정리합니다</p>
          </div>
          <div className="date-selector glass-morphism" style={{ padding: '8px 16px' }}>
            2026년 3월 24일 (화)
          </div>
        </div>

        <div className="pds-grid">
          {/* MON-WED columns for preview */}
          {[ 'PLAN', 'DO', 'SEE' ].map((section) => (
            <div key={section} className="pds-column">
              <h3 className="section-title">{section}</h3>
              <div className="timeline-container glass-morphism">
                {section === 'SEE' ? (
                  <div style={{ padding: '15px', color: 'var(--text-dim)', fontSize: '0.9rem' }}>
                    <p>클로드의 요약:</p>
                    <div style={{ marginTop: '10px', fontStyle: 'italic', background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '8px' }}>
                      "오늘은 머신러닝의 기초 개념을 90% 달성했습니다. 오후 8시 이후에는 충분한 휴식을 취하는 것이 좋습니다."
                    </div>
                  </div>
                ) : (
                  hours.map(h => (
                    <div key={h} className="hour-block">
                      {intervals.map(m => (
                        <div key={`${h}-${m}`} className="timeline-row">
                          <div className="time-label">{m === '00' ? `${h}:00` : ''}</div>
                          <div className={`grid-cell ${section === 'PLAN' ? 'plan-cell' : 'do-cell'}`}>
                            {section === 'PLAN' && tasks[`${h}:${m}`] && (
                              <div className="task-pill fade-in">
                                {tasks[`${h}:${m}`]}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Claude Interaction Widget */}
      <div className="ai-guide glass-morphism">
        <div className="ai-header">
          <span>Claude AI 플래너</span>
          <span style={{ cursor: 'pointer' }}>×</span>
        </div>
        <div className="ai-messages">
          <div className="msg-ai">
            <strong>MCP 서버 연결 완료</strong><br />
            클로드 데스크탑 앱에서 <code>pds-mcp-server</code> 도구를 사용하여 일정을 직접 관리할 수 있습니다.
          </div>
          <div className="msg-ai" style={{ fontSize: '0.8rem', background: 'rgba(255,255,255,0.05)' }}>
            1. 'ai_study_guide.md' 자료를 읽도록 요청하세요.<br />
            2. 'PDS 일정을 10분 단위로 짜줘'라고 말해보세요.
          </div>
        </div>
        <div className="ai-input">
          <input type="text" placeholder="클로드에게 질문하세요..." />
        </div>
      </div>
    </div>
  );
};

export default App;
