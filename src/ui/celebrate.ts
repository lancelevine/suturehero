/**
 * Celebration effects (2026-11-30, work order step 2): a short burst of cyan and gold sparks when a drill finishes
 * with stars, bigger for a new personal best. Off in Exam mode, when the system asks for reduced motion, or when
 * `suturehero.effects.v1` is "off". Draws on its own overlay canvas for BURST_MS and then removes it.
 */
export const EFFECTS_KEY = 'suturehero.effects.v1';
export const BURST_MS = 1500;
const COLORS = ['#3fd8ff', '#8cecff', '#ffc65c', '#ffe3a1', '#ffffff'];
/** Sparks per star, and extra for a new personal best. */
const SPARKS_PER_STAR = 40;
const BEST_BONUS_SPARKS = 80;

export interface CelebrationContext {
  exam: boolean;
  reducedMotion: boolean;
  setting: string | null;
}

export function sparkCount(stars: number, newBest: boolean, context: CelebrationContext): number {
  if (context.exam || context.reducedMotion || context.setting === 'off' || stars <= 0) return 0;
  return stars * SPARKS_PER_STAR + (newBest ? BEST_BONUS_SPARKS : 0);
}

function currentContext(): CelebrationContext {
  let setting: string | null = null;
  try { setting = localStorage.getItem(EFFECTS_KEY); } catch { /* blocked storage: effects stay on */ }
  return {
    exam: new URL(location.href).searchParams.get('exercise') === 'exam',
    reducedMotion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    setting,
  };
}

interface Spark { x: number; y: number; vx: number; vy: number; color: string; size: number }

/** Plays the burst over the page; returns how many sparks were drawn (0 when effects are off). */
export function celebrate(stars: number, newBest: boolean, random: () => number = Math.random): number {
  if (typeof document === 'undefined') return 0;
  const count = sparkCount(stars, newBest, currentContext());
  if (!count) return 0;
  const canvas = document.createElement('canvas');
  canvas.className = 'celebration';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: '50' });
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * scale;
  canvas.height = innerHeight * scale;
  document.body.append(canvas);
  const context = canvas.getContext('2d');
  if (!context) { canvas.remove(); return 0; }
  const origins = newBest ? [0.3, 0.5, 0.7] : [0.5];
  const sparks: Spark[] = Array.from({ length: count }, (_, i) => {
    const angle = random() * Math.PI * 2, speed = (2 + random() * 6) * scale;
    return { x: canvas.width * origins[i % origins.length], y: canvas.height * 0.4, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 3 * scale,
      color: COLORS[Math.floor(random() * COLORS.length)], size: (1.5 + random() * 2.5) * scale };
  });
  const start = performance.now();
  const frame = (now: number) => {
    const t = (now - start) / BURST_MS;
    if (t >= 1) { canvas.remove(); return; }
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = 1 - t;
    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy; s.vy += 0.12 * scale; s.vx *= 0.99;
      context.fillStyle = s.color;
      context.beginPath(); context.arc(s.x, s.y, s.size, 0, Math.PI * 2); context.fill();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return count;
}
