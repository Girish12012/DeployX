import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Zap, Mail, ArrowLeft, Send } from 'lucide-react';
import StarField from '../components/StarField';
import { authApi } from '../lib/api';
import '../styles/auth.css';

export default function ForgotPasswordPage() {
  const navigate  = useNavigate();
  const [email,   setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [status,  setStatus]  = useState(null); // { type: 'success'|'error', text }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setStatus({ type: 'error', text: 'Please enter your email address.' });
      return;
    }

    setLoading(true);
    setStatus(null);

    try {
      const data = await authApi.forgotPassword({ email: trimmed });

      // In dev mode, when email service is not configured, the API returns the OTP
      const devOtp = data.otp;

      setStatus({
        type: 'success',
        text: data.message + (devOtp ? ` (Dev OTP: ${devOtp})` : ''),
      });

      // Navigate to OTP page after a brief moment so user can read the message
      setTimeout(() => {
        navigate(`/verify-otp?email=${encodeURIComponent(trimmed)}`);
      }, 1800);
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

      <Link to="/login" className="auth-back">
        <ArrowLeft size={16} /> Back to login
      </Link>

      <div className="auth-card">
        {/* Logo */}
        <div className="auth-logo">
          <div className="auth-logo-icon">
            <Zap size={18} color="#fff" fill="#fff" />
          </div>
          <span className="auth-logo-name">Deploy<span>X</span></span>
        </div>

        <h1 className="auth-heading">Forgot Password?</h1>
        <p className="auth-subheading">
          Enter your account email and we'll send a 6-digit OTP to your inbox.
        </p>

        {status && (
          <div className={`auth-alert ${status.type}`}>{status.text}</div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-label" htmlFor="fp-email">Email address</label>
            <div className="input-icon-wrap">
              <Mail size={15} className="input-icon" />
              <input
                id="fp-email"
                type="email"
                className="form-input with-icon"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                autoComplete="email"
              />
            </div>
          </div>

          <button type="submit" className="btn-auth" disabled={loading}>
            {loading ? (
              <span>Sending OTP <span className="spin">⟳</span></span>
            ) : (
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                <Send size={16} /> Send OTP
              </span>
            )}
          </button>

          <button
            type="button"
            className="auth-text-button"
            onClick={() => navigate('/login')}
          >
            ← Back to Login
          </button>
        </form>

        <p className="auth-footer-text">
          Don't have an account? <Link to="/signup">Sign Up</Link>
        </p>
      </div>
    </div>
  );
}
