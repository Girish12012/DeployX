import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Zap, LayoutDashboard, FolderGit2, Rocket, Globe, FileText,
  BarChart2, Settings, HelpCircle, LogOut, Plus, Bell,
  GitBranch, ExternalLink, Clock, RefreshCw, X, CheckCircle,
  AlertCircle, Loader, ChevronRight,
} from 'lucide-react';
import StarField from '../components/StarField';
import { pipelineApi } from '../lib/api';
import '../styles/dashboard.css';

const STATUS_CONFIG = {
  queued:    { label: 'Queued',    color: 'var(--color-text-muted)',  icon: <Clock size={12} /> },
  cloning:   { label: 'Cloning',   color: '#fbbf24',            icon: <Loader size={12} className="spin" /> },
  building:  { label: 'Building',  color: '#fbbf24',            icon: <Loader size={12} className="spin" /> },
  pushing:   { label: 'Pushing',   color: '#a78bfa',            icon: <Loader size={12} className="spin" /> },
  deploying: { label: 'Deploying', color: '#60a5fa',            icon: <Loader size={12} className="spin" /> },
  success:   { label: 'Live',      color: 'var(--success)',     icon: <CheckCircle size={12} /> },
  failed:    { label: 'Failed',    color: 'var(--error, #f87171)', icon: <AlertCircle size={12} /> },
};

const SIDEBAR_NAV = [
  { icon: <LayoutDashboard size={16} />, label: 'Dashboard', id: 'dashboard' },
  { icon: <FolderGit2 size={16} />, label: 'Projects', id: 'projects' },
  { icon: <Rocket size={16} />, label: 'Deployments', id: 'deployments' },
  { icon: <Globe size={16} />, label: 'Domains', id: 'domains' },
  { icon: <FileText size={16} />, label: 'Logs', id: 'logs' },
  { icon: <BarChart2 size={16} />, label: 'Analytics', id: 'analytics' },
  { icon: <Settings size={16} />, label: 'Settings', id: 'settings' },
];

function formatTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// ── Deploy Modal ──────────────────────────────────────────────────────────────
function DeployModal({ onClose, onDeployStart }) {
  const [repoUrl, setRepoUrl] = useState('');
  const [branch, setBranch] = useState('main');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const EXAMPLE_REPOS = [
    'https://github.com/dockersamples/node-bulletin-board',
    'https://github.com/heroku/node-js-getting-started',
  ];

  const handleDeploy = async (e) => {
    e.preventDefault();
    if (!repoUrl.includes('github.com')) {
      setError('Please enter a valid GitHub repository URL.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await pipelineApi.deploy({ githubRepoUrl: repoUrl, branch });
      onDeployStart(data.deployment);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <button className="modal-close" onClick={onClose}><X size={14} /></button>
        <h2 className="modal-title">🚀 Deploy from GitHub</h2>
        <p className="modal-subtitle">
          Paste a public GitHub repo URL — DeployX will clone it, build a Docker image, push to DockerHub, and deploy it on your AWS EC2 instance automatically.
        </p>

        {error && <div className="dashboard-alert error">{error}</div>}

        <form onSubmit={handleDeploy} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="form-field">
            <label className="form-label">GitHub Repository URL</label>
            <div className="input-icon-wrap">
              <GitBranch size={15} className="input-icon" />
              <input
                type="url"
                className="form-input with-icon"
                placeholder="https://github.com/username/repo"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', alignSelf: 'center' }}>Try:</span>
              {EXAMPLE_REPOS.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setRepoUrl(url)}
                  style={{
                    fontSize: '10px', padding: '3px 8px', borderRadius: '6px',
                    background: 'var(--sky-50)', border: '1px solid var(--sky-200)',
                    color: 'var(--sky-600)', cursor: 'pointer',
                  }}
                >
                  {url.replace('https://github.com/', '')}
                </button>
              ))}
            </div>
            <p style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
              Supports Node.js, Python, React/Vite, Next.js, and static HTML apps.
              A <code style={{ color: 'var(--sky-600)', background: 'var(--sky-50)', padding: '1px 4px', borderRadius: '4px' }}>Dockerfile</code> is auto-generated if missing.
            </p>
          </div>

          <div className="form-field">
            <label className="form-label">Branch</label>
            <input
              type="text"
              className="form-input"
              placeholder="main"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
            <button
              type="button"
              style={{ flex: 1, padding: '12px', borderRadius: '8px', background: 'var(--slate-100)', border: '1px solid var(--color-border)', color: 'var(--color-text-sub)', fontSize: '14px', cursor: 'pointer' }}
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn-auth" style={{ flex: 2, margin: 0, borderRadius: '8px' }} disabled={loading}>
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                  <Loader size={14} className="spin" /> Starting pipeline...
                </span>
              ) : (
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                  <Rocket size={14} /> Deploy Now
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Live Log Panel ────────────────────────────────────────────────────────────
function LogPanel({ deployment, onClose }) {
  const [logs, setLogs] = useState(deployment.logs || []);
  const [status, setStatus] = useState(deployment.status);
  const [publicUrl, setPublicUrl] = useState(deployment.publicUrl || null);
  const logsEndRef = useRef(null);
  const esRef = useRef(null);

  useEffect(() => {
    if (['success', 'failed'].includes(status)) return;

    const es = pipelineApi.streamLogs(deployment._id);
    esRef.current = es;

    es.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'log') {
          setLogs((prev) => [...prev, msg.line]);
        } else if (msg.type === 'status') {
          setStatus(msg.status);
          if (msg.publicUrl) setPublicUrl(msg.publicUrl);
        }
      } catch (_) {}
    };

    return () => es.close();
  }, [deployment._id, status]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.queued;
  const isRunning = !['success', 'failed'].includes(status);

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal log-modal">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <h2 className="modal-title" style={{ marginBottom: '4px' }}>
              {deployment.project}
            </h2>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: cfg.color }}>
              {cfg.icon} {cfg.label}
            </span>
          </div>
          <button className="modal-close" style={{ position: 'static' }} onClick={onClose}><X size={14} /></button>
        </div>

        {publicUrl && (
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="visit-link"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '16px', fontSize: '14px', padding: '8px 14px', borderRadius: '8px', background: 'var(--sky-50)', border: '1px solid var(--sky-200)', color: 'var(--sky-700)', fontWeight: '600' }}
          >
            🌐 {publicUrl} <ExternalLink size={12} />
          </a>
        )}

        <div className="logs-viewer">
          <div className="logs-titlebar">
            <div className="t-dot red" /><div className="t-dot yellow" /><div className="t-dot green" />
            <span style={{ marginLeft: '8px', fontSize: '12px', color: '#64748b', fontFamily: 'monospace' }}>
              {deployment.project} — build log
            </span>
            {isRunning && (
              <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#fbbf24' }}>
                <Loader size={10} className="spin" /> Running...
              </span>
            )}
          </div>
          <div className="logs-body" style={{ maxHeight: '360px', overflowY: 'auto' }}>
            {logs.length === 0 && (
              <div style={{ color: 'var(--color-text-muted)', fontSize: '13px' }}>Waiting for pipeline to start...</div>
            )}
            {logs.map((line, i) => (
              <div key={i} className="log-line">
                <span className="log-msg">{line}</span>
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const navigate = useNavigate();
  const [currentUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('deployxUser')); } catch { return null; }
  });
  const [activeNav, setActiveNav] = useState('dashboard');
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [deployments, setDeployments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [logDeployment, setLogDeployment] = useState(null);

  const loadDeployments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await pipelineApi.getDeployments();
      setDeployments(data.deployments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!currentUser?.id) { navigate('/login'); return; }
    loadDeployments();
  }, [currentUser, loadDeployments, navigate]);

  // Poll for in-progress deployments every 3s
  useEffect(() => {
    const hasPending = deployments.some((d) => !['success', 'failed'].includes(d.status));
    if (!hasPending) return;
    const t = setInterval(loadDeployments, 3000);
    return () => clearInterval(t);
  }, [deployments, loadDeployments]);

  const handleDeployStart = (dep) => {
    setDeployments((prev) => [dep, ...prev]);
    setLogDeployment(dep);
  };

  const handleLogOpen = (dep) => setLogDeployment(dep);

  const handleLogClose = () => {
    setLogDeployment(null);
    loadDeployments();
  };

  const handleLogout = () => {
    localStorage.removeItem('deployxUser');
    navigate('/login');
  };

  const userId = currentUser?.id || 'deployx';
  const displayName = currentUser?.name || currentUser?.email || userId;
  const initials = displayName.slice(0, 2).toUpperCase();
  const avatar = currentUser?.avatar;

  const stats = {
    total: deployments.length,
    live: deployments.filter((d) => d.status === 'success').length,
    building: deployments.filter((d) => !['success', 'failed'].includes(d.status)).length,
    projects: new Set(deployments.map((d) => d.project)).size,
  };

  return (
    <div className="dashboard-layout">
      <div className="space-bg" />
      <div className="grid-overlay" />
      <StarField />

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon"><Zap size={14} color="#fff" fill="#fff" /></div>
          <span>Deploy<span>X</span></span>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-label">Main</div>
          {SIDEBAR_NAV.map((item) => (
            <button
              key={item.id}
              className={`sidebar-nav-item ${activeNav === item.id ? 'active' : ''}`}
              onClick={() => setActiveNav(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === 'deployments' && stats.building > 0 && (
                <span className="sidebar-badge" style={{ background: '#fbbf24', color: '#000' }}>{stats.building}</span>
              )}
            </button>
          ))}
        </div>

        <div className="sidebar-section" style={{ marginTop: 'auto' }}>
          <div className="sidebar-section-label">Help</div>
          <button className="sidebar-nav-item"><span className="nav-icon"><HelpCircle size={16} /></span><span>Docs</span></button>
          <button className="sidebar-nav-item" onClick={handleLogout}><span className="nav-icon"><LogOut size={16} /></span><span>Log out</span></button>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            {avatar
              ? <img src={avatar} alt="avatar" className="sidebar-avatar" style={{ objectFit: 'cover' }} />
              : <div className="sidebar-avatar">{initials}</div>
            }
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{displayName}</div>
              <div className="sidebar-user-plan">
                <span style={{ width: '6px', height: '6px', background: 'var(--success)', borderRadius: '50%', display: 'inline-block', marginRight: '4px' }} />
                {stats.live} live
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <div className="topbar-title">Dashboard</div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
              GitHub → Docker → DockerHub → AWS
            </div>
          </div>
          <div className="topbar-right">
            <button className="topbar-icon-btn" onClick={loadDeployments} title="Refresh">
              <RefreshCw size={15} className={loading ? 'spin' : ''} />
            </button>
            <button className="topbar-icon-btn"><Bell size={15} /></button>
            <button className="btn-new-project" onClick={() => setShowDeployModal(true)}>
              <Plus size={14} /> Deploy Repo
            </button>
          </div>
        </header>

        <div className="dashboard-content">
          {error && <div className="dashboard-alert error">{error}</div>}

          {/* Stats */}
          <div className="stats-row">
            {[
              { label: 'Total Deployments', value: stats.total, icon: <Rocket size={14} /> },
              { label: 'Live on AWS', value: stats.live, icon: <Globe size={14} />, color: 'var(--success)' },
              { label: 'Building', value: stats.building, icon: <Loader size={14} />, color: '#fbbf24' },
              { label: 'Projects', value: stats.projects, icon: <FolderGit2 size={14} /> },
            ].map((s) => (
              <div key={s.label} className="stat-card">
                <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ color: s.color || 'var(--sky-500)' }}>{s.icon}</span>
                  {s.label}
                </div>
                <div className="stat-value" style={{ color: s.color || undefined }}>{loading ? '—' : s.value}</div>
              </div>
            ))}
          </div>

          {/* Deploy CTA if no deployments */}
          {!loading && deployments.length === 0 && (
            <div className="panel" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>🚀</div>
              <h2 style={{ color: 'var(--slate-900)', marginBottom: '8px' }}>Deploy your first project</h2>
              <p style={{ color: 'var(--color-text-sub)', marginBottom: '24px', fontSize: '14px' }}>
                Paste a GitHub repo URL — DeployX builds a Docker image, pushes to DockerHub, and deploys on AWS EC2.
              </p>
              <button className="btn-new-project" style={{ margin: '0 auto' }} onClick={() => setShowDeployModal(true)}>
                <Plus size={14} /> Deploy from GitHub
              </button>
            </div>
          )}

          {/* Deployments table */}
          {deployments.length > 0 && (
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Deployments</div>
                <button
                  onClick={loadDeployments}
                  disabled={loading}
                  style={{ background: 'none', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--color-text-muted)', fontSize: '13px', cursor: 'pointer' }}
                >
                  <RefreshCw size={12} className={loading ? 'spin' : ''} /> Refresh
                </button>
              </div>

              <table className="deployments-table">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Status</th>
                    <th>Deployed</th>
                    <th>Live URL</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {deployments.map((d) => {
                    const cfg = STATUS_CONFIG[d.status] || STATUS_CONFIG.queued;
                    const isRunning = !['success', 'failed'].includes(d.status);
                    return (
                      <tr key={d._id}>
                        <td>
                          <div className="project-name-cell">
                            <div className={`project-dot ${d.dot || 'blue'}`} />
                            <div>
                              <div className="project-name">{d.project}</div>
                              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                                {d.branch} {d.githubRepoUrl && <span>· {d.githubRepoUrl.replace('https://github.com/', '')}</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: cfg.color }}>
                            {isRunning ? <span className="spin">{cfg.icon}</span> : cfg.icon} {cfg.label}
                          </span>
                        </td>
                        <td style={{ color: 'var(--color-text-muted)', fontSize: '12px' }}>
                          <Clock size={11} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                          {formatTime(d.deployedAt || d.createdAt)}
                        </td>
                        <td>
                          {d.publicUrl ? (
                            <a href={d.publicUrl} className="visit-link" target="_blank" rel="noreferrer">
                              Visit <ExternalLink size={11} />
                            </a>
                          ) : (
                            <span style={{ color: 'var(--color-text-muted)', fontSize: '12px' }}>
                              {isRunning ? 'Deploying...' : '—'}
                            </span>
                          )}
                        </td>
                        <td>
                          <button
                            onClick={() => handleLogOpen(d)}
                            style={{ background: 'none', color: 'var(--color-text-muted)', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
                          >
                            Logs <ChevronRight size={12} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* How it works */}
          <div>
            <div className="panel-header" style={{ marginBottom: '16px' }}>
              <div className="panel-title">How It Works</div>
            </div>
            <div className="quick-start-steps">
              {[
                { num: '1', title: 'Paste Repo URL', desc: 'Enter any public GitHub repo URL and branch', icon: <GitBranch size={18} /> },
                { num: '2', title: 'Auto Build', desc: 'We detect your framework (Node, Python, React, Next.js, static) and build a Docker image locally', icon: <Zap size={18} /> },
                { num: '3', title: 'Push & Deploy', desc: 'Image is pushed to DockerHub then pulled and run on your AWS EC2 with a unique port', icon: <Globe size={18} /> },
              ].map((step) => (
                <div key={step.num} className="quick-step">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div className="quick-step-num">{step.num}</div>
                    <span style={{ color: 'var(--sky-500)' }}>{step.icon}</span>
                  </div>
                  <div className="quick-step-title">{step.title}</div>
                  <div className="quick-step-desc">{step.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showDeployModal && (
        <DeployModal onClose={() => setShowDeployModal(false)} onDeployStart={handleDeployStart} />
      )}

      {logDeployment && (
        <LogPanel deployment={logDeployment} onClose={handleLogClose} />
      )}
    </div>
  );
}
