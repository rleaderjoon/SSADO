import React, { useState, useEffect, useMemo } from 'react';
import './App.css';

// ─── Utils ────────────────────────────────────────────────────────────────────
const getDateKey = (date) => date.toISOString().split('T')[0];

const formatDateLabel = (dateKey) => {
  const d = new Date(dateKey + 'T00:00:00');
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${d.getMonth() + 1}/${d.getDate()} (${days[d.getDay()]})`;
};

// ─── Constants ────────────────────────────────────────────────────────────────
const COLORS = ['#6c5ce7', '#0984e3', '#00b894', '#fdcb6e', '#e17055', '#fd79a8', '#b2bec3'];
const PATTERNS = [
  { label: '채우기', value: 'solid' },
  { label: '사선',   value: 'stripe' },
  { label: '점선',   value: 'dot' },
];
const VISIBLE_DAYS = 3;
const hours     = Array.from({ length: 14 }, (_, i) => i + 8);
const intervals = ['00', '10', '20', '30', '40', '50'];

const MCP_PROMPTS = [
  {
    label: '일정 생성',
    text: 'materials 폴더의 학습 자료를 읽고, 오늘 08:00부터 10분 단위로 학습 일정을 짜서 update_pds_schedule 도구로 PDS UI에 반영해줘.',
  },
  {
    label: '하루 요약',
    text: '오늘 날짜의 PLAN과 DO 항목을 비교 분석해서, 달성률과 개선점을 한국어로 3줄 이내로 요약해줘.',
  },
  {
    label: '내일 계획',
    text: '오늘의 학습 결과를 바탕으로 내일 집중해야 할 항목과 시간 배분 계획을 10분 단위로 만들어서 update_pds_schedule로 반영해줘.',
  },
  {
    label: '자료 분석',
    text: 'list_materials 도구로 자료 목록을 확인하고, 각 파일의 핵심 내용을 요약한 뒤 학습 순서를 추천해줘.',
  },
];

// ─── Cell styling ─────────────────────────────────────────────────────────────
const getCellStyle = (cell) => {
  if (!cell?.color) return {};
  const { color, pattern } = cell;
  switch (pattern) {
    case 'stripe':
      return {
        background: `repeating-linear-gradient(45deg, ${color}55, ${color}55 3px, transparent 3px, transparent 7px)`,
        borderColor: `${color}90`,
      };
    case 'dot':
      return {
        backgroundImage: `radial-gradient(circle, ${color}99 1.5px, transparent 1.5px)`,
        backgroundSize: '6px 6px',
        borderColor: `${color}90`,
      };
    default:
      return { background: `${color}55`, borderColor: color };
  }
};

// ─── Deep merge (local wins over incoming for existing keys) ──────────────────
const deepMerge = (local, incoming) => {
  if (!incoming || typeof incoming !== 'object') return local;
  if (!local   || typeof local    !== 'object') return incoming;
  const result = { ...incoming };
  Object.keys(local).forEach(key => {
    if (local[key] && typeof local[key] === 'object' && !Array.isArray(local[key])
        && incoming[key] && typeof incoming[key] === 'object') {
      result[key] = deepMerge(local[key], incoming[key]);
    } else {
      result[key] = local[key]; // local always wins
    }
  });
  return result;
};

// ─── App ──────────────────────────────────────────────────────────────────────
const App = () => {
  const todayKey = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return getDateKey(d);
  }, []);

  const [materials] = useState([
    { id: 1, name: 'AI 학습 방법론 (Obsidian)', type: 'markdown' },
    { id: 2, name: '2024 머신러닝 강의 (Notion)', type: 'link' },
  ]);

  // schedule: { [dateKey]: { plan: { taskNames: {[hour]: string}, cells: {[timeKey]: {color,pattern}} }, do: {...} } }
  const [schedule, setSchedule]       = useState({});
  const [activeTabs, setActiveTabs]   = useState({});   // { [dateKey]: 'plan' | 'do' }
  const [scrollOffset, setScrollOffset] = useState(0);
  const [slideDir, setSlideDir]       = useState('');   // 'left' | 'right' | ''
  const [showSee, setShowSee]         = useState(false);
  const [isPainting, setIsPainting]   = useState(false);
  const [paintColor, setPaintColor]   = useState('#6c5ce7');
  const [paintPattern, setPaintPattern] = useState('solid');
  const [colorPicker, setColorPicker] = useState(null); // { x, y, dateKey, tab, timeKey }

  // Poll schedule.json — merge with local state so user changes are never lost
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/data/schedule.json?t=' + Date.now());
        if (res.ok) {
          const data = await res.json();
          if (data && typeof data === 'object') {
            setSchedule(prev => deepMerge(prev, data));
          }
        }
      } catch {}
    };
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, []);

  // Global mouseup → stop painting
  useEffect(() => {
    const up = () => setIsPainting(false);
    document.addEventListener('mouseup', up);
    return () => document.removeEventListener('mouseup', up);
  }, []);

  // Click outside color picker → close
  useEffect(() => {
    if (!colorPicker) return;
    const down = (e) => {
      if (!e.target.closest('.color-picker-popup')) setColorPicker(null);
    };
    document.addEventListener('mousedown', down);
    return () => document.removeEventListener('mousedown', down);
  }, [colorPicker]);

  // Visible date range
  const visibleDates = useMemo(() => {
    const base = new Date(todayKey + 'T00:00:00');
    return Array.from({ length: VISIBLE_DAYS }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + scrollOffset + i);
      return getDateKey(d);
    });
  }, [todayKey, scrollOffset]);

  // ── Navigation with slide animation ─────────────────────────────────────────
  const navigate = (dir) => {
    setSlideDir(dir > 0 ? 'right' : 'left');
    setScrollOffset(v => v + dir);
    setTimeout(() => setSlideDir(''), 320);
  };

  // ── Helpers ──────────────────────────────────────────────────────────────────
  const getTab  = (dk) => activeTabs[dk] || 'plan';
  const getData = (dk, tab) => schedule[dk]?.[tab] || { taskNames: {}, cells: {} };

  const updateTaskName = (dk, tab, hour, val) =>
    setSchedule(prev => ({
      ...prev,
      [dk]: { ...prev[dk], [tab]: { ...prev[dk]?.[tab], taskNames: { ...prev[dk]?.[tab]?.taskNames, [hour]: val } } },
    }));

  const paintCell = (dk, tab, timeKey, color, pattern) =>
    setSchedule(prev => ({
      ...prev,
      [dk]: {
        ...prev[dk],
        [tab]: {
          ...prev[dk]?.[tab],
          cells: { ...prev[dk]?.[tab]?.cells, [timeKey]: color ? { color, pattern } : undefined },
        },
      },
    }));

  // ── Cell mouse handlers ───────────────────────────────────────────────────────
  const onCellDown = (e, dk, tab, tk) => {
    e.preventDefault();
    setIsPainting(true);
    paintCell(dk, tab, tk, paintColor, paintPattern);
  };
  const onCellEnter = (dk, tab, tk) => {
    if (isPainting) paintCell(dk, tab, tk, paintColor, paintPattern);
  };
  const onCellUp = (e, dk, tab, tk) => {
    setIsPainting(false);
    setColorPicker({ x: e.clientX, y: e.clientY, dk, tab, tk });
  };

  // ── Color picker actions ──────────────────────────────────────────────────────
  const applyStyle = (color, pattern) => {
    if (!colorPicker) return;
    paintCell(colorPicker.dk, colorPicker.tab, colorPicker.tk, color, pattern);
    setPaintColor(color);
    setPaintPattern(pattern);
    setColorPicker(null);
  };
  const clearCell = () => {
    if (!colorPicker) return;
    paintCell(colorPicker.dk, colorPicker.tab, colorPicker.tk, null, null);
    setColorPicker(null);
  };

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="app-container">

      {/* ── Sidebar ──────────────────────────────────────────────────────────── */}
      <aside className="sidebar">
        <header className="header">
          <h1>PDS-MCP</h1>
        </header>
        <section>
          <p className="section-title">자료 주입</p>
          <div className="material-drop-zone glass-morphism">
            <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>드래그하거나 클릭하여 추가</p>
          </div>
          <div style={{ marginTop: '16px' }}>
            {materials.map(m => (
              <div key={m.id} className="material-item glass-morphism">
                📄 {m.name}
              </div>
            ))}
          </div>
        </section>
      </aside>

      {/* ── Main ─────────────────────────────────────────────────────────────── */}
      <main className="main-content">
        <div className="pds-header">
          <div>
            <h2>PDS 일정표</h2>
            <p style={{ color: 'var(--text-dim)', fontSize: '0.84rem' }}>PLAN · DO · SEE</p>
          </div>
          <button
            className={`see-toggle-btn glass-morphism${showSee ? ' active' : ''}`}
            onClick={() => setShowSee(v => !v)}
          >
            {showSee ? '요약 닫기 ✕' : '요약 보기 ✦'}
          </button>
        </div>

        <div className="dates-wrapper">
          {/* Left nav */}
          <button data-testid="nav-prev" className="nav-btn glass-morphism" onClick={() => navigate(-1)}>‹</button>

          {/* Date columns */}
          <div data-offset={scrollOffset} className={`dates-grid${slideDir ? ' slide-' + slideDir : ''}`}>
            {visibleDates.map(dk => {
              const tab  = getTab(dk);
              const data = getData(dk, tab);
              const isToday = dk === todayKey;
              return (
                <div key={dk} className={`date-column${isToday ? ' today' : ''}`}>
                  <div className="date-header glass-morphism">
                    <span className={`date-label${isToday ? ' today-label' : ''}`}>
                      {isToday ? '오늘 · ' : ''}{formatDateLabel(dk)}
                    </span>
                    <div className="tab-switcher">
                      <button
                        className={`tab-btn${tab === 'plan' ? ' active' : ''}`}
                        onClick={() => setActiveTabs(p => ({ ...p, [dk]: 'plan' }))}
                      >PLAN</button>
                      <button
                        className={`tab-btn${tab === 'do' ? ' active' : ''}`}
                        onClick={() => setActiveTabs(p => ({ ...p, [dk]: 'do' }))}
                      >DO</button>
                    </div>
                  </div>

                  <div className="timeline-container glass-morphism">
                    {hours.map(h => (
                      <div key={h} className="hour-row">
                        <div className="time-label">{h}:00</div>
                        <input
                          className="task-name-input"
                          type="text"
                          placeholder="할 일"
                          value={data.taskNames?.[h] || ''}
                          onChange={e => updateTaskName(dk, tab, h, e.target.value)}
                        />
                        <div className="hour-cells">
                          {intervals.map(m => {
                            const tk = `${h}:${m}`;
                            return (
                              <div
                                key={tk}
                                className="grid-cell"
                                style={getCellStyle(data.cells?.[tk])}
                                onMouseDown={e => onCellDown(e, dk, tab, tk)}
                                onMouseEnter={() => onCellEnter(dk, tab, tk)}
                                onMouseUp={e => onCellUp(e, dk, tab, tk)}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right nav */}
          <button data-testid="nav-next" className="nav-btn glass-morphism" onClick={() => navigate(1)}>›</button>
        </div>
      </main>

      {/* ── SEE Panel ────────────────────────────────────────────────────────── */}
      <aside className={`see-panel${showSee ? ' open' : ''}`}>
        <div className="see-panel-inner">
          <h3 className="section-title" style={{ marginBottom: '12px' }}>Claude 요약 (SEE)</h3>
          <div className="see-summary glass-morphism">
            <p style={{ color: 'var(--text-dim)', fontSize: '0.82rem', lineHeight: 1.7 }}>
              MCP 도구로 일정 분석 후<br />Claude의 요약이 여기에 표시됩니다.
            </p>
          </div>

          <div style={{ marginTop: '20px' }}>
            <h4 className="section-title" style={{ marginBottom: '12px' }}>MCP 권장 프롬프트</h4>
            {MCP_PROMPTS.map(({ label, text }) => (
              <div key={label} className="prompt-card glass-morphism">
                <div className="prompt-card-header">
                  <span className="prompt-label">{label}</span>
                  <button
                    className="prompt-copy-btn"
                    onClick={() => navigator.clipboard.writeText(text)}
                  >복사</button>
                </div>
                <p className="prompt-text">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* ── Color Picker Popup ───────────────────────────────────────────────── */}
      {colorPicker && (
        <div
          className="color-picker-popup glass-morphism"
          style={{
            left: Math.min(colorPicker.x + 10, window.innerWidth  - 215),
            top:  Math.min(colorPicker.y + 10, window.innerHeight - 110),
          }}
        >
          <div className="picker-row">
            <span className="picker-label">색상</span>
            <div className="color-swatches">
              {COLORS.map(c => (
                <div
                  key={c}
                  className={`color-swatch${paintColor === c ? ' selected' : ''}`}
                  style={{ background: c }}
                  onClick={() => applyStyle(c, paintPattern)}
                />
              ))}
              <div className="color-swatch clear-swatch" title="지우기" onClick={clearCell}>✕</div>
            </div>
          </div>
          <div className="picker-row">
            <span className="picker-label">패턴</span>
            <div className="pattern-btns">
              {PATTERNS.map(p => (
                <button
                  key={p.value}
                  className={`pattern-btn${paintPattern === p.value ? ' active' : ''}`}
                  onClick={() => applyStyle(paintColor, p.value)}
                >{p.label}</button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
