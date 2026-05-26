import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Zap, GitBranch, Globe, Settings2, FileText, GitMerge,
  BarChart2, Users, RotateCcw, ArrowRight, Check, ChevronRight
} from 'lucide-react';
import Navbar from '../components/Navbar';
import StarField from '../components/StarField';
import TerminalPreview from '../components/TerminalPreview';
import '../styles/landing.css';

/* ─── ROCKET ─── */
function Rocket() {
  return (
    <div className="rocket-wrapper">
      <div className="rocket-trail" />
      <svg className="rocket-svg" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Body */}
        <ellipse cx="40" cy="35" rx="12" ry="22" fill="url(#rocketBody)" />
        {/* Nose */}
        <ellipse cx="40" cy="14" rx="12" ry="10" fill="url(#rocketNose)" />
        {/* Window */}
        <circle cx="40" cy="30" r="5" fill="#0ff" opacity="0.9" />
        <circle cx="40" cy="30" r="3" fill="#fff" opacity="0.6" />
        {/* Fins left */}
        <path d="M28 50 L22 65 L35 55 Z" fill="url(#finGrad)" />
        {/* Fins right */}
        <path d="M52 50 L58 65 L45 55 Z" fill="url(#finGrad)" />
        {/* Exhaust glow */}
        <ellipse cx="40" cy="60" rx="7" ry="12" fill="url(#exhaustGrad)" opacity="0.9" />
        <ellipse cx="40" cy="65" rx="4" ry="8" fill="#fff" opacity="0.7" />
        <defs>
          <linearGradient id="rocketBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e0eaff" />
            <stop offset="100%" stopColor="#a0b4e0" />
          </linearGradient>
          <linearGradient id="rocketNose" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00d4ff" />
            <stop offset="100%" stopColor="#7c3aed" />
          </linearGradient>
          <linearGradient id="finGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#00d4ff" />
          </linearGradient>
          <linearGradient id="exhaustGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff8800" />
            <stop offset="50%" stopColor="#ffdd00" />
            <stop offset="100%" stopColor="transparent" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

/* ─── FEATURES DATA ─── */
const FEATURES = [
  { icon: <GitBranch size={22} />, title: 'Auto Deploy from GitHub', desc: 'Push to any branch and DeployX instantly detects changes and deploys your app with zero configuration.' },
  { icon: <Globe size={22} />, title: 'Global Edge CDN', desc: 'Your app is served from 50+ edge locations worldwide for lightning-fast response times globally.' },
  { icon: <Settings2 size={22} />, title: 'Custom Domains', desc: 'Connect any domain in seconds. SSL certificates are auto-provisioned and renewed automatically.' },
  { icon: <FileText size={22} />, title: 'Real-time Logs', desc: 'Stream live build and runtime logs directly in your browser. Debug faster with instant feedback.' },
  { icon: <GitMerge size={22} />, title: 'CI/CD Integration', desc: 'Full pipeline support with preview deployments for every pull request and branch environment.' },
  { icon: <BarChart2 size={22} />, title: 'Analytics Dashboard', desc: 'Track visitors, page views, bandwidth, and Core Web Vitals in one unified dashboard.' },
  { icon: <Users size={22} />, title: 'Team Collaboration', desc: 'Invite teammates, manage roles, and collaborate on deployments with a unified workspace.' },
  { icon: <RotateCcw size={22} />, title: 'Instant Rollbacks', desc: 'One-click rollback to any previous deployment. Never worry about a bad deploy again.' },
];

/* ─── PRICING DATA ─── */
const PLANS = [
  {
    name: 'Hobby',
    price: '0',
    desc: 'Perfect for personal projects and experiments.',
    features: ['Custom Domains', 'Global CDN', '1 GB Bandwidth', '100 MB Storage', 'Community Support', '3 Projects'],
    cta: 'Get Started',
    ctaStyle: 'outline',
    featured: false,
  },
  {
    name: 'Pro',
    price: '20',
    desc: 'Everything you need for professional projects.',
    features: ['Unlimited Projects', '100 GB Bandwidth', '10 GB Storage', 'CI/CD Integration', 'Real-time Analytics', 'Priority Support', 'Custom Environments', 'Team Members (5)'],
    cta: 'Start Free Trial',
    ctaStyle: 'filled',
    featured: true,
    badge: 'Most Popular',
  },
  {
    name: 'Enterprise',
    price: '99',
    desc: 'For teams that need power, scale, and support.',
    features: ['Unlimited Everything', '1 TB Bandwidth', '100 GB Storage', 'SSO & SAML', 'SLA 99.99%', 'Dedicated Support', 'Custom Contracts', 'Advanced Security'],
    cta: 'Contact Sales',
    ctaStyle: 'outline',
    featured: false,
  },
];

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div>
      {/* Backgrounds */}
      <div className="space-bg" />
      <div className="grid-overlay" />
      <StarField />

      {/* Navbar */}
      <Navbar />

      {/* ─── HERO ─── */}
      <section className="hero" id="hero">
        <Rocket />

        <div style={{ position: 'relative', zIndex: 2, maxWidth: '900px' }}>
          <div className="hero-eyebrow">
            <span className="hero-eyebrow-dot" />
            Now in Public Beta — Free to Get Started
          </div>

          <h1 className="hero-title">
            <span className="hero-title-main">DeployX</span>
          </h1>

          <p className="hero-subtitle">Deploy Faster. Scale Smarter.</p>
          <p className="hero-desc">Cloud hosting platform for modern developers. Push to GitHub and go live in seconds.</p>

          <div className="hero-cta">
            <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
              Get Started <ArrowRight size={18} />
            </button>
            <button className="btn btn-outline" onClick={() => navigate('/login')}>
              View Docs
            </button>
          </div>

          <div className="hero-stats">
            {[
              { icon: <Globe size={16} />, value: 'Global Edge CDN', label: 'Lightning-fast CDN' },
              { icon: <GitBranch size={16} />, value: 'Auto Deploy', label: 'From Git to Global' },
              { icon: <Zap size={16} />, value: 'Secure', label: 'Enterprise Grade' },
              { icon: <BarChart2 size={16} />, value: 'Scalable', label: 'Built to Scale' },
            ].map((stat, i) => (
              <div key={i} className="hero-stat">
                <div className="hero-stat-icon">{stat.icon}</div>
                <div className="hero-stat-text">
                  <div className="hero-stat-value">{stat.value}</div>
                  <div className="hero-stat-label">{stat.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── WHY DEPLOYX ─── */}
      <section className="section" id="features" style={{ paddingTop: '60px' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '60px' }}>
            <div className="section-label" style={{ display: 'inline-flex' }}>
              <Zap size={12} /> Why DeployX?
            </div>
            <h2 className="section-title">
              Everything you need to deploy<br />
              <span className="neon-text">at light speed</span>
            </h2>
            <p className="section-subtitle">
              Built for developers who demand performance, reliability, and a delightful experience.
            </p>
          </div>

          <div className="features-grid">
            {FEATURES.map((f, i) => (
              <div
                key={i}
                className="feature-card"
                style={{ animationDelay: `${i * 0.08}s` }}
              >
                <div className="feature-icon">{f.icon}</div>
                <div className="feature-title">{f.title}</div>
                <div className="feature-desc">{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TERMINAL SECTION ─── */}
      <section className="terminal-section section" id="terminal-section">
        <div className="container">
          <div className="terminal-section-inner">
            <div className="terminal-copy">
              <div className="section-label">
                <Zap size={12} /> One Command Deploy
              </div>
              <h2 className="section-title">
                Deploy with<br />
                <span className="neon-text">one command</span>
              </h2>
              <p className="section-subtitle">
                From zero to production in seconds. DeployX handles builds, edge distribution, and SSL automatically.
              </p>
              <div className="terminal-copy-features">
                {[
                  'Automatic build detection for 40+ frameworks',
                  'Zero-downtime deployments every time',
                  'Instant preview URLs for every branch',
                  'Built-in environment variable management',
                ].map((f, i) => (
                  <div key={i} className="terminal-feat">
                    <span className="terminal-feat-dot" />
                    {f}
                  </div>
                ))}
              </div>
            </div>
            <TerminalPreview />
          </div>
        </div>
      </section>

      {/* ─── PRICING ─── */}
      <section className="pricing section" id="pricing">
        <div className="container">
          <div className="section-label" style={{ display: 'inline-flex' }}>
            <Zap size={12} /> Simple, Transparent Pricing
          </div>
          <h2 className="section-title">
            Pay only for what you <span className="neon-text">use</span>
          </h2>
          <p className="section-subtitle">
            Start free and scale as you grow. No hidden fees, no surprises.
          </p>

          <div className="pricing-grid">
            {PLANS.map((plan, i) => (
              <div key={i} className={`pricing-card ${plan.featured ? 'featured' : ''}`}>
                {plan.badge && <div className="pricing-badge">{plan.badge}</div>}
                <div className="pricing-plan-name">{plan.name}</div>
                <div className="pricing-price">
                  <span>$</span>{plan.price}<sub>/mo</sub>
                </div>
                <div className="pricing-desc">{plan.desc}</div>
                <ul className="pricing-features">
                  {plan.features.map((f, j) => (
                    <li key={j} className="pricing-feature">
                      <div className="pricing-feature-check">
                        <Check size={10} strokeWidth={3} />
                      </div>
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  className={`pricing-cta ${plan.ctaStyle}`}
                  onClick={() => navigate(plan.name === 'Enterprise' ? '/contact' : '/signup')}
                >
                  {plan.cta}
                </button>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '40px', color: 'var(--color-text-muted)', fontSize: '14px' }}>
            View all plans <ChevronRight size={14} style={{ verticalAlign: 'middle' }} />
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="footer" id="contact">
        <div className="container">
          <div className="footer-inner">
            <div className="footer-brand">
              <div className="nav-logo" style={{ marginBottom: 0 }}>
                <div className="nav-logo-icon">
                  <Zap size={14} color="#fff" fill="#fff" />
                </div>
                Deploy<span style={{ color: 'var(--sky-400)' }}>X</span>
              </div>
              <p>The modern cloud hosting platform for developers who ship fast and scale smart.</p>
            </div>
            {[
              { title: 'Product', links: ['Features', 'Pricing', 'Changelog', 'Roadmap'] },
              { title: 'Developers', links: ['Docs', 'API Reference', 'CLI', 'Status'] },
              { title: 'Company', links: ['About', 'Blog', 'Careers', 'Contact'] },
            ].map((col, i) => (
              <div key={i} className="footer-col">
                <h4>{col.title}</h4>
                {col.links.map(l => <a key={l} href="#">{l}</a>)}
              </div>
            ))}
          </div>
          <div className="footer-bottom">
            <span>© 2026 DeployX, Inc. All rights reserved.</span>
            <span>Built with ⚡ for developers</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
