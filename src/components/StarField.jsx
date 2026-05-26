import React from 'react';

function Particle({ x, y, size, delay, duration, opacity }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        background: `radial-gradient(circle, rgba(14,165,233,${opacity}) 0%, rgba(56,189,248,${opacity * 0.5}) 100%)`,
        animation: `twinkle ${duration}s ease-in-out ${delay}s infinite`,
      }}
    />
  );
}

const PARTICLES = Array.from({ length: 60 }, (_, i) => ({
  id: i,
  x: Math.random() * 100,
  y: Math.random() * 100,
  size: Math.random() * 3 + 1,
  delay: Math.random() * 5,
  duration: 3 + Math.random() * 4,
  opacity: 0.08 + Math.random() * 0.12,
}));

export default function StarField() {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: -1, overflow: 'hidden', pointerEvents: 'none' }}>
      {PARTICLES.map(p => <Particle key={p.id} {...p} />)}
    </div>
  );
}
