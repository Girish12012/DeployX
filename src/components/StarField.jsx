import React, { useEffect, useRef } from 'react';

function Star({ x, y, size, delay, duration }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        background: 'white',
        opacity: 0.4,
        animation: `twinkle ${duration}s ease-in-out ${delay}s infinite`,
      }}
    />
  );
}

const STARS = Array.from({ length: 120 }, (_, i) => ({
  id: i,
  x: Math.random() * 100,
  y: Math.random() * 100,
  size: Math.random() * 2 + 0.5,
  delay: Math.random() * 4,
  duration: 2 + Math.random() * 3,
}));

export default function StarField() {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: -1, overflow: 'hidden', pointerEvents: 'none' }}>
      {STARS.map(s => <Star key={s.id} {...s} />)}
    </div>
  );
}
