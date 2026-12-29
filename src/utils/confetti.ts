import type { ThemeId } from '../types';

const PALETTES: Record<ThemeId, string[]> = {
  office: ['#0D7A5F', '#D95D39', '#E5B85B', '#1E3A5F', '#4CB59B'],
  gala: ['#E5B85B', '#F8F4EA', '#C88D2E', '#B57B20', '#FFF2CC'],
  tet: ['#F4B942', '#D93829', '#FFF6E5', '#FF8E3C', '#FFD97D'],
  teambuilding: ['#F25C3B', '#0B74B8', '#F2A516', '#0E8A6D', '#FFFFFF'],
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  shape: 'rect' | 'circle';
  alpha: number;
  life: number;
  maxLife: number;
}

export function launchConfetti(theme: ThemeId, intensity: 'normal' | 'grand' = 'normal'): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'confetti-canvas';
  document.body.appendChild(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const colors = PALETTES[theme];
  const count = intensity === 'grand' ? 160 : 95;
  const particles: Particle[] = [];

  for (let i = 0; i < count; i++) {
    const side = i % 3;
    const originX = side === 0 ? w * 0.2 : side === 1 ? w * 0.8 : w * 0.5;
    const originY = side === 2 ? h * 0.35 : h * 0.55;
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
    const speed = 5 + Math.random() * (intensity === 'grand' ? 11 : 8);
    particles.push({
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      size: 6 + Math.random() * 6,
      color: colors[i % colors.length],
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.24,
      shape: i % 4 === 0 ? 'circle' : 'rect',
      alpha: 1,
      life: 0,
      maxLife: 90 + Math.random() * 55,
    });
  }

  let raf = 0;
  const step = () => {
    ctx.clearRect(0, 0, w, h);
    let alive = 0;
    for (const p of particles) {
      p.life++;
      if (p.life >= p.maxLife) continue;
      alive++;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24;
      p.vx *= 0.985;
      p.rotation += p.vRot;
      p.alpha = 1 - Math.pow(p.life / p.maxLife, 2);

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      }
      ctx.restore();
    }
    if (alive > 0) {
      raf = requestAnimationFrame(step);
    } else {
      cancelAnimationFrame(raf);
      canvas.remove();
    }
  };
  raf = requestAnimationFrame(step);
}
