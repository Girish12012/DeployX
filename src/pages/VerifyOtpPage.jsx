import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Zap, ArrowLeft, KeyRound, RefreshCw } from 'lucide-react';
import StarField from '../components/StarField';
import { authApi } from '../lib/api';
import '../styles/auth.css';

const OTP_LENGTH = 6;

export default function VerifyOtpPage() {
  const navigate        = useNavigate();
  const [searchParams]  = useSearchParams();
  const email           = searchParams.get('email') || '';

  const [digits,  setDigits]  = useState(Array(OTP_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);
  const [status,  setStatus]  = useState(null);
  const [resendCd, setResendCd] = useState(0); // resend cooldown seconds
  const inputRefs = useRef([]);

  // Redirect if no email in URL
  useEffect(() => {
    if (!email) navigate('/forgot-password');
  }, [email, navigate]);

  // Countdown timer for resend cooldown
  useEffect(() => {
    if (resendCd <= 0) return;
    const t = setInterval(() => setResendCd((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [resendCd]);

  // ── OTP box helpers ──────────────────────────────────────────────────────
  const handleDigitChange = (index, value) => {
    // Allow paste of full OTP
    if (value.length > 1) {
      const pasted = value.replace(/\D/g, '').slice(0, OTP_LENGTH).split('');
      const next   = Array(OTP_LENGTH).fill('');
      pasted.forEach((ch, i) => { next[i] = ch; });
      setDigits(next);
      inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
      return;
    }

    const ch = value.replace(/\D/g, '');
    const next = [...digits];
    next[index] = ch;
    setDigits(next);

    if (ch && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const otpValue = digits.join('');

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (otpValue.length !== OTP_LENGTH) {
      setStatus({ type: 'error', text: 'Please enter all 6 digits.' });
      return;
    }

    setLoading(true);
    setStatus(null);

    try {
      const data = await authApi.verifyOtp({ email, otp: otpValue });
      setStatus({ type: 'success', text: data.message });

      setTimeout(() => {
        navigate(`/reset-password?email=${encodeURIComponent(email)}`);
      }, 1200);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
      // Clear digits on wrong OTP so user retypes cleanly
      setDigits(Array(OTP_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  // ── Resend OTP ────────────────────────────────────────────────────────────
  const handleResend = async () => {
    if (resendCd > 0) return;
    setLoading(true);
    setStatus(null);

    try {
      const data = await authApi.forgotPassword({ email });
      setStatus({ type: 'success', text: `OTP resent. ${data.otp ? `(Dev OTP: ${data.otp})` : ''}` });
      setDigits(Array(OTP_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
      setResendCd(60); // 60-second cooldown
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

      <Link to="/forgot-password" className="auth-back">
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

        <h1 className="auth-heading">Verify OTP</h1>
        <p className="auth-subheading">
          A 6-digit code was sent to <strong style={{ color: 'var(--sky-600)' }}>{email}</strong>
        </p>

        {status && (
          <div className={`auth-alert ${status.type}`}>{status.text}</div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          {/* Info banner */}
          <div className="auth-reset-note">
            <KeyRound size={16} />
            <span>Enter the OTP from your inbox. It expires in 8 minutes.</span>
          </div>

          {/* OTP digit boxes */}
          <div className="otp-boxes-row">
            {digits.map((d, i) => (
              <input
                key={i}
                id={`otp-digit-${i}`}
                ref={(el) => { inputRefs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={6}           /* allow paste of 6 digits into first box */
                className={`otp-digit-box ${d ? 'filled' : ''}`}
                value={d}
                onChange={(e) => handleDigitChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                autoFocus={i === 0}
                autoComplete="one-time-code"
              />
            ))}
          </div>

          <button
            type="submit"
            className="btn-auth"
            disabled={loading || otpValue.length !== OTP_LENGTH}
          >
            {loading ? <span>Verifying <span className="spin">⟳</span></span> : 'Verify OTP'}
          </button>
        </form>

        {/* Resend */}
        <div style={{ textAlign: 'center', marginTop: '16px' }}>
          <button
            type="button"
            className="auth-text-button"
            onClick={handleResend}
            disabled={loading || resendCd > 0}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={13} />
            {resendCd > 0 ? `Resend in ${resendCd}s` : 'Resend OTP'}
          </button>
        </div>

        <button
          type="button"
          className="auth-text-button"
          style={{ display: 'block', margin: '12px auto 0' }}
          onClick={() => navigate('/forgot-password')}
        >
          ← Use a different email
        </button>
      </div>
    </div>
  );
}
