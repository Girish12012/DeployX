import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Zap, GitBranch, ArrowLeft, Eye, EyeOff, Mail, User, Lock } from 'lucide-react';
import StarField from '../components/StarField';
import { authApi } from '../lib/api';
import '../styles/auth.css';

export default function SignupPage() {
  const navigate = useNavigate();
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '' });

  const handle = (e) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const submitSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const data = await authApi.signup({ name: form.name, email: form.email, password: form.password });
      localStorage.setItem('deployxUser', JSON.stringify(data.user));
      navigate('/dashboard');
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

        <h1 className="auth-heading">Create your account</h1>
        <p className="auth-subheading">Deploy any GitHub repo on AWS in seconds</p>

        {status && (
          <div className={`auth-alert ${status.type}`}>{status.text}</div>
        )}

        {/* GitHub OAuth */}
        <div className="auth-social">
          <button className="btn-social" type="button" onClick={handleGithubLogin}>
            <GitBranch size={16} /> Continue with GitHub
          </button>
        </div>

        <div className="auth-divider">
          <div className="auth-divider-line" />
          <span className="auth-divider-text">or sign up with email</span>
          <div className="auth-divider-line" />
        </div>

        <form className="auth-form" onSubmit={submitSignup}>
          {/* Name */}
          <div className="form-field">
            <label className="form-label">Full Name</label>
            <div className="input-icon-wrap">
              <User size={15} className="input-icon" />
              <input
                type="text"
                name="name"
                className="form-input with-icon"
                placeholder="Girish Kumar"
                value={form.name}
                onChange={handle}
              />
            </div>
          </div>

          {/* Gmail */}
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

          {/* Password */}
          <div className="form-field">
            <label className="form-label">Password</label>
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
                minLength={8}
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
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="auth-footer-text">
          Already have an account? <Link to="/login">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
