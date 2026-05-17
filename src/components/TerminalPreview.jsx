import React, { useState, useEffect, useRef } from 'react';

const LINES = [
  { text: '$ npx deployx@latest', type: 'cmd', delay: 0 },
  { text: '> Connecting to DeployX...', type: 'output', delay: 600 },
  { text: '> Analyzing project...', type: 'output', delay: 1200 },
  { text: '> Building project...', type: 'output', delay: 1800 },
  { text: '> Optimizing assets...', type: 'output', delay: 2600 },
  { text: '> Uploading assets...', type: 'output', delay: 3200 },
  { text: '> Deploying to edge network...', type: 'output', delay: 3900 },
  { text: '> Deployment successful 🚀', type: 'success', delay: 4800 },
  { text: '', type: 'spacer', delay: 5200 },
  { text: '  Your app is live at:', type: 'info', delay: 5300 },
  { text: '  https://your-app.deployx.app', type: 'url', delay: 5800 },
];

export default function TerminalPreview() {
  const [visibleLines, setVisibleLines] = useState([]);
  const [running, setRunning] = useState(false);
  const containerRef = useRef(null);
  const timeoutsRef = useRef([]);

  const runAnimation = () => {
    if (running) return;
    setRunning(true);
    setVisibleLines([]);
    timeoutsRef.current.forEach(clearTimeout);
    timeoutsRef.current = [];

    LINES.forEach((line, i) => {
      const t = setTimeout(() => {
        setVisibleLines(prev => [...prev, line]);
        if (containerRef.current) {
          containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
        if (i === LINES.length - 1) {
          setTimeout(() => {
            setRunning(false);
          }, 2000);
        }
      }, line.delay);
      timeoutsRef.current.push(t);
    });
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting && !running) runAnimation(); },
      { threshold: 0.3 }
    );
    const el = document.getElementById('terminal-section');
    if (el) observer.observe(el);
    return () => {
      observer.disconnect();
      timeoutsRef.current.forEach(clearTimeout);
    };
  }, []);

  const getClass = (type) => {
    if (type === 'cmd') return 'terminal-cmd';
    if (type === 'success') return 'terminal-output success';
    if (type === 'url') return 'terminal-output url';
    if (type === 'info') return 'terminal-output';
    return 'terminal-output';
  };

  return (
    <div className="terminal-window">
      <div className="terminal-titlebar">
        <div className="t-dot red" />
        <div className="t-dot yellow" />
        <div className="t-dot green" />
        <span className="terminal-titlebar-label">deployx — bash</span>
        <button
          onClick={runAnimation}
          disabled={running}
          style={{
            marginLeft: 'auto',
            padding: '3px 10px',
            borderRadius: '4px',
            background: 'rgba(0,212,255,0.1)',
            border: '1px solid rgba(0,212,255,0.2)',
            color: 'var(--neon-blue)',
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            cursor: running ? 'not-allowed' : 'pointer',
            opacity: running ? 0.5 : 1,
          }}
        >
          ▶ Run
        </button>
      </div>
      <div className="terminal-body" ref={containerRef} style={{ minHeight: '260px' }}>
        {visibleLines.map((line, i) => (
          line.type === 'spacer' ? <br key={i} /> : (
            <div key={i} className="terminal-line" style={{ animation: 'fadeInUp 0.3s ease both' }}>
              {line.type === 'cmd' && <span className="terminal-prompt">$</span>}
              {line.type !== 'cmd' && <span style={{ width: '8px' }} />}
              <span className={getClass(line.type)}>{line.text.replace(/^\$\s*/, '').replace(/^>\s*/, '')}</span>
            </div>
          )
        ))}
        {running && (
          <div className="terminal-line">
            <span className="terminal-cursor" />
          </div>
        )}
      </div>
    </div>
  );
}
