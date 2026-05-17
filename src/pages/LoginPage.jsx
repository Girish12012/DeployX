import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Zap, GitBranch, ArrowLeft, Eye, EyeOff, KeyRound, Mail, User, Lock } from 'lucide-react';
import StarField from '../components/StarField';
import { authApi } from '../lib/api';
import '../styles/auth.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('login'); // 'login' | 'reset'
  const [status, setStatus] = useState(null);
  const [liveOtp, setLiveOtp] = useState('');
  const [otpStep, setOtpStep] = useState(false); // false = email entry, true = otp+password entry
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [resetForm, setResetForm] = useState({ email: '', otp: '', password: '' });

  // Handle OAuth redirect (GitHub sends ?oauthUser=...)
  useEffect(() => {
    const oauthUser = searchParams.get('oauthUser');
    if (oauthUser) {
      try {
        const user = JSON.parse(decodeURIComponent(oauthUser));
        localStorage.setItem('deployxUser', JSON.stringify(user));
        navigate('/dashboard');
      } catch (_) {}
    }
  }, [searchParams, navigate]);

  const handle = (e) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  const handleReset = (e) => setResetForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  // ── Login submit ──────────────────────────────────────────────────────────
  const submitLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const data = await authApi.login({ email: form.email, password: form.password });
      // Merge name into saved user (fallback to empty string if missing)
      const userToSave = { ...data.user, name: data.user.name || '' };
      localStorage.setItem('deployxUser', JSON.stringify(userToSave));
      navigate('/dashboard');
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  // ── Step 1: request OTP ───────────────────────────────────────────────────
  const requestOtp = async (e) => {
    e.preventDefault();
    const email = resetForm.email || form.email;
    if (!email) {
      setStatus({ type: 'error', text: 'Enter your email first.' });
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      const data = await authApi.requestPasswordOtp({ email });
      setLiveOtp(data.otp || '');
      setResetForm((p) => ({ ...p, email, otp: data.otp || p.otp }));
      setOtpStep(true);
      setStatus({ type: 'success', text: data.message });
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: change password ───────────────────────────────────────────────
  const changePassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const data = await authApi.changePassword(resetForm);
      setStatus({ type: 'success', text: data.message });
      setTimeout(() => {
        setMode('login');
        setOtpStep(false);
        setLiveOtp('');
        setResetForm({ email: '', otp: '', password: '' });
        setStatus(null);
      }, 1500);
    } catch (error) {
      setStatus({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleGithubLogin = () => {
    window.location.href = 'http://localhost:5000/api/auth/github';
  };

  return (
    <div className="auth-page">
      <div className="space-bg" />
      <div className="grid-overlay" />
      <StarField />
      <div className="auth-glow-1" />
      <div className="auth-glow-2" />

      <Link to="/" className="auth-back">
        <ArrowLeft size={16} /> Back to home
      </Link>

      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">
            <Zap size={18} color="#fff" fill="#fff" />
          </div>
          <span className="auth-logo-name">Deploy<span>X</span></span>
        </div>

        <h1 className="auth-heading">
          {mode === 'login' ? 'Welcome back' : 'Reset Password'}
        </h1>
        <p className="auth-subheading">
          {mode === 'login'
            ? 'Sign in to your DeployX account'
            : otpStep
              ? 'Enter the OTP sent to your Gmail and set a new password'
              : 'Enter your Gmail to receive an OTP'}
        </p>

        {status && (
          <div className={`auth-alert ${status.type}`}>{status.text}</div>
        )}

        {/* ── LOGIN MODE ─────────────────────────────────────────────────── */}
        {mode === 'login' ? (
          <>
            {/* GitHub OAuth */}
            <div className="auth-social">
              <button className="btn-social" type="button" onClick={handleGithubLogin}>
                <GitBranch size={16} /> Continue with GitHub
              </button>
            </div>

            <div className="auth-divider">
              <div className="auth-divider-line" />
              <span className="auth-divider-text">or sign in with email</span>
              <div className="auth-divider-line" />
            </div>

            <form className="auth-form" onSubmit={submitLogin}>


              {/* Gmail field */}
              <div className="form-field">
                <label className="form-label">Gmail</label>
                <div className="input-icon-wrap">
                  <Mail size={15} className="input-icon" />
                  <input
                    type="email"
                    name="email"
                    className="form-input with-icon"
                    placeholder="you@gmail.com"
                    value={form.email}
                    onChange={handle}
                    required
                  />
                </div>
              </div>

              {/* Password field */}
              <div className="form-field">
                <div className="form-field-row">
                  <label className="form-label" style={{ margin: 0 }}>Password</label>
                  <button
                    type="button"
                    className="form-link form-link-button"
                    onClick={() => {
                      setMode('reset');
                      setResetForm((p) => ({ ...p, email: form.email }));
                      setStatus(null);
                    }}
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="input-icon-wrap">
                  <Lock size={15} className="input-icon" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    name="password"
                    className="form-input with-icon"
                    placeholder="Min. 8 characters"
                    value={form.password}
                    onChange={handle}
                    required
                    style={{ paddingRight: '44px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="input-eye-btn"
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn-auth" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </>
        ) : (
          /* ── RESET PASSWORD MODE ──────────────────────────────────────── */
          <form className="auth-form" onSubmit={otpStep ? changePassword : requestOtp}>
            <div className="auth-reset-note">
              <KeyRound size={16} />
              <span>
                {otpStep
                  ? 'Enter the OTP from your Gmail inbox.'
                  : 'We\'ll send a 6-digit OTP to your Gmail.'}
              </span>
            </div>

            {/* Email field */}
            <div className="form-field">
              <label className="form-label">Gmail</label>
              <div className="input-icon-wrap">
                <Mail size={15} className="input-icon" />
                <input
                  type="email"
                  name="email"
                  className="form-input with-icon"
                  placeholder="you@gmail.com"
                  value={resetForm.email}
                  onChange={handleReset}
                  required
                  disabled={otpStep}
                />
              </div>
            </div>

            {!otpStep ? (
              <button type="submit" className="btn-auth" disabled={loading}>
                {loading ? 'Sending OTP...' : 'Send OTP to Gmail'}
              </button>
            ) : (
              <>
                {liveOtp && (
                  <div className="live-otp-box">
                    <span>Dev OTP (check Gmail in prod)</span>
                    <strong>{liveOtp}</strong>
                  </div>
                )}

                <div className="form-field">
                  <label className="form-label">OTP Code</label>
                  <input
                    type="text"
                    name="otp"
                    className="form-input"
                    placeholder="6-digit OTP"
                    value={resetForm.otp}
                    onChange={handleReset}
                    required
                    maxLength={6}
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">New Password</label>
                  <input
                    type="password"
                    name="password"
                    className="form-input"
                    placeholder="Min. 8 characters"
                    value={resetForm.password}
                    onChange={handleReset}
                    required
                  />
                </div>

                <button type="submit" className="btn-auth" disabled={loading}>
                  {loading ? 'Changing...' : 'Change Password'}
                </button>

                <button
                  type="button"
                  className="auth-text-button"
                  onClick={() => { setOtpStep(false); setLiveOtp(''); }}
                >
                  ← Use a different email
                </button>
              </>
            )}

            <button
              type="button"
              className="auth-text-button"
              onClick={() => { setMode('login'); setStatus(null); setOtpStep(false); }}
            >
              Back to login
            </button>
          </form>
        )}

        <p className="auth-footer-text">
          Don't have an account? <Link to="/signup">Sign Up</Link>
        </p>
      </div>
    </div>
  );
}
