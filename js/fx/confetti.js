const COLORS = ['#FF7A3D', '#FFC857', '#2EC4B6', '#EEF4ED', '#F4B942', '#8DA9C4'];

export function confetti(count = 120) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) count = 30;
  const layer = document.getElementById('fx-layer');
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'confetti';
    p.style.background = COLORS[i % COLORS.length];
    p.style.left = `${Math.random() * 100}vw`;
    layer.append(p);
    const drift = (Math.random() * 2 - 1) * 120;
    const dur = 1800 + Math.random() * 1800;
    p.animate([
      { transform: `translate(0, -20px) rotate(0deg)`, opacity: 1 },
      { transform: `translate(${drift}px, 105vh) rotate(${Math.random() * 900}deg)`, opacity: 0.9 },
    ], { duration: dur, delay: Math.random() * 500, easing: 'cubic-bezier(.25,.6,.5,1)', fill: 'forwards' })
      .onfinish = () => p.remove();
  }
}
