import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Zap } from 'lucide-react';

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <Link to="/" className="nav-logo">
        <div className="nav-logo-icon">
          <Zap size={16} color="#fff" fill="#fff" />
        </div>
        Deploy<span>X</span>
      </Link>

      <ul className="nav-links">
        {['Features', 'Pricing', 'Docs', 'Blog', 'Contact'].map(item => (
          <li key={item}>
            <a href={`#${item.toLowerCase()}`} className="nav-link">{item}</a>
          </li>
        ))}
      </ul>

      <div className="nav-actions">
        <button className="btn-nav-login" onClick={() => navigate('/login')}>Login</button>
        <button className="btn-nav-signup" onClick={() => navigate('/signup')}>Sign Up</button>
      </div>
    </nav>
  );
}
