import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Zap, Lock, Eye, EyeOff, ArrowLeft, CheckCircle } from 'lucide-react';
import StarField from '../components/StarField';
import { authApi } from '../lib/api';
import '../styles/auth.css';

export default function ResetPasswordPage() {
  const navigate       = useNavigate();
  const [searchParams] = useSearchParams();
  const email          = searchParams.get('email') || '';

  const [form,     setForm]     = useState({ password: '', confirmPassword: '' });
  const [showPw,   setShowPw]   = useState(false);
  const [showCpw,  setShowCpw]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [status,   setStatus]   = useState(null);
  const [done,     setDone]     = useState(false);

  // Redirect if no email
  useEffect(() => {
    if (!email) navigate('/forgot-password');
  }, [email, navigate]);

  const handle = (e) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  // ── Strength checker ──────────────────────────────────────────────────────
  const pw = form.password;
  const strength = {
    length:   pw.length >= 8,
    letter:   /[a-zA-Z]/.test(pw),
    digit:    /\d/.test(pw),
    special:  /[^a-zA-Z0-9]/.test(pw),
  };
  const strengthScore  = Object.values(strength).filter(Boolean).length;
  const strengthLabel  = ['', 'Weak', 'Fair', 'Good', 'Strong'][strengthScore] || '';
  const strengthColor  = ['', '#ef4444', '#f59e0b', '#22c55e', '#00d4ff'][strengthScore] || '';

  const passwordsMatch = form.password && form.confirmPassword && form.password === form.confirmPassword;

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!strength.length || !strength.letter || !strength.digit) {
      setStatus({ type: 'error', text: 'Password must be at least 8 characters with a letter and a number.' });
      return;
    }
    if (form.password !== form.confirmPassword) {
      setStatus({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setLoading(true);
    setStatus(null);

    try {
      const data = await authApi.resetPassword({
        email,
        password:        form.password,
        confirmPassword: form.confirmPassword,
      });

      setStatus({ type: 'success', text: data.message });
      setDone(true);

      // Auto-redirect to login after success
      setTimeout(() => navigate('/login'), 2500);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="space-bg" />
      <div className="grid-overlay" />
      <StarField />
      <div className="auth-glow-1" />
      <div className="auth-glow-2" />

      <Link to="/verify-otp" className="auth-back">
        <ArrowLeft size={16} /> Back
      </Link>

      <div className="auth-card">
        {/* Logo */}
        <div className="auth-logo">
          <div className="auth-logo-icon">
            <Zap size={18} color="#fff" fill="#fff" />
          </div>
          <span className="auth-logo-name">Deploy<span>X</span></span>
        </div>

        <h1 className="auth-heading">Reset Password</h1>
        <p className="auth-subheading">
          Create a new password for <strong style={{ color: 'var(--sky-600)' }}>{email}</strong>
        </p>

        {status && (
          <div className={`auth-alert ${status.type}`}>{status.text}</div>
        )}

        {done ? (
          /* ── Success state ─────────────────────────────────────────────── */
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <CheckCircle size={52} color="var(--success)" style={{ margin: '0 auto 16px' }} />
            <p style={{ color: 'var(--color-text-sub)', fontSize: '14px' }}>
              Redirecting you to login…
            </p>
          </div>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            {/* New password */}
            <div className="form-field">
              <label className="form-label" htmlFor="rp-password">New Password</label>
              <div className="input-icon-wrap">
                <Lock size={15} className="input-icon" />
                <input
                  id="rp-password"
                  type={showPw ? 'text' : 'password'}
                  name="password"
                  className="form-input with-icon"
                  placeholder="Min. 8 chars, letter + number"
                  value={form.password}
                  onChange={handle}
                  required
                  autoFocus
                  style={{ paddingRight: '44px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  className="input-eye-btn"
                  tabIndex={-1}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {/* Strength bar */}
              {pw.length > 0 && (
                <div style={{ marginTop: '8px' }}>
                  <div className="pw-strength-bar">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="pw-strength-segment"
                        style={{ background: n <= strengthScore ? strengthColor : 'var(--slate-200)' }}
                      />
                    ))}
                  </div>
                  <span style={{ fontSize: '11px', color: strengthColor }}>{strengthLabel}</span>
                </div>
              )}

              {/* Requirement checklist */}
              {pw.length > 0 && (
                <div className="pw-checklist">
                  <span className={strength.length  ? 'check ok' : 'check'}>✓ At least 8 characters</span>
                  <span className={strength.letter  ? 'check ok' : 'check'}>✓ Contains a letter</span>
                  <span className={strength.digit   ? 'check ok' : 'check'}>✓ Contains a number</span>
                  <span className={strength.special ? 'check ok' : 'check'}>✓ Special character (optional)</span>
                </div>
              )}
            </div>

            {/* Confirm password */}
            <div className="form-field">
              <label className="form-label" htmlFor="rp-confirm">Confirm Password</label>
              <div className="input-icon-wrap">
                <Lock size={15} className="input-icon" />
                <input
                  id="rp-confirm"
                  type={showCpw ? 'text' : 'password'}
                  name="confirmPassword"
                  className="form-input with-icon"
                  placeholder="Repeat your new password"
                  value={form.confirmPassword}
                  onChange={handle}
                  required
                  style={{ paddingRight: '44px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowCpw((p) => !p)}
                  className="input-eye-btn"
                  tabIndex={-1}
                >
                  {showCpw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {/* Match indicator */}
              {form.confirmPassword && (
                <span style={{
                  fontSize: '12px',
                  color: passwordsMatch ? 'var(--success)' : 'var(--error)',
                  marginTop: '6px',
                  display: 'block',
                }}>
                  {passwordsMatch ? '✓ Passwords match' : '✗ Passwords do not match'}
                </span>
              )}
            </div>

            <button
              type="submit"
              className="btn-auth"
              disabled={loading || !passwordsMatch || !strength.length || !strength.letter || !strength.digit}
            >
              {loading ? <span>Resetting <span className="spin">⟳</span></span> : 'Reset Password'}
            </button>
          </form>
        )}

        <p className="auth-footer-text">
          Remember it now? <Link to="/login">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
