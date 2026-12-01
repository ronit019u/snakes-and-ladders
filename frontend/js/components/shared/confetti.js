// js/components/shared/confetti.js
// Small dependency-free confetti burst. Pieces are plain DOM nodes animated
// with CSS (see .confetti-piece in style.css) and removed when they finish.
const COLOURS = ['#f97316', '#facc15', '#38bdf8', '#22c55e', '#e879f9', '#f43f5e'];

export function launchConfetti(count = 90) {
  // Respect the OS "reduce motion" setting.
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.className = 'confetti-piece';
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = COLOURS[i % COLOURS.length];
    p.style.width = `${6 + Math.random() * 6}px`;
    p.style.height = `${10 + Math.random() * 8}px`;
    p.style.animationDuration = `${2.6 + Math.random() * 2.2}s`;
    p.style.animationDelay = `${Math.random() * 0.9}s`;
    p.style.setProperty('--drift', `${(Math.random() - 0.5) * 240}px`);
    p.style.setProperty('--spin', `${360 + Math.random() * 720}deg`);
    layer.appendChild(p);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 6500);
}
