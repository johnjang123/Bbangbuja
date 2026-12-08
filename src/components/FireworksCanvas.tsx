import React, { useEffect, useRef } from 'react';

interface FireworksCanvasProps {
  isVictory?: boolean;
  burstKey?: number;
}

export const FireworksCanvas: React.FC<FireworksCanvasProps> = ({
  isVictory = true,
  burstKey = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let animationFrameId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const victoryColors = [
      '#f59e0b',
      '#fbbf24',
      '#ef4444',
      '#10b981',
      '#3b82f6',
      '#ec4899',
      '#fde047',
      '#fb923c',
    ];
    const finishColors = [
      '#f59e0b',
      '#fb923c',
      '#fde047',
      '#38bdf8',
      '#34d399',
      '#f472b6',
    ];
    const palette = isVictory ? victoryColors : finishColors;

    class Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      color: string;
      alpha: number;
      decay: number;
      gravity: number;
      size: number;
      sparkle: boolean;

      constructor(x: number, y: number, color: string, speedScale = 1) {
        this.x = x;
        this.y = y;
        const angle = Math.random() * Math.PI * 2;
        const speed = (Math.random() * 6.5 + 2.2) * speedScale;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.color = color;
        this.alpha = 1.0;
        this.decay = Math.random() * 0.014 + 0.012;
        this.gravity = 0.09;
        this.size = Math.random() * 2.8 + 1.8;
        this.sparkle = Math.random() > 0.4;
      }

      update() {
        this.vx *= 0.965;
        this.vy *= 0.965;
        this.vy += this.gravity;
        this.x += this.vx;
        this.y += this.vy;
        this.alpha -= this.decay;
      }

      draw(c: CanvasRenderingContext2D) {
        if (this.alpha <= 0) return;
        c.save();
        c.globalAlpha = Math.max(0, this.alpha);
        c.shadowBlur = this.sparkle ? 10 : 4;
        c.shadowColor = this.color;
        c.fillStyle = this.color;
        c.beginPath();
        c.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    class Firework {
      x: number;
      y: number;
      tx: number;
      ty: number;
      vx: number;
      vy: number;
      color: string;
      exploded: boolean;
      particles: Particle[];

      constructor(instant = false, customX?: number, customY?: number) {
        this.tx = customX ?? Math.random() * (width * 0.84) + width * 0.08;
        this.ty = customY ?? Math.random() * (height * 0.45) + height * 0.1;
        this.color = palette[Math.floor(Math.random() * palette.length)];
        this.particles = [];

        if (instant) {
          this.x = this.tx;
          this.y = this.ty;
          this.vx = 0;
          this.vy = 0;
          this.exploded = false;
          this.explode();
        } else {
          this.x = this.tx + (Math.random() - 0.5) * 120;
          this.y = height - 10;
          const angle = Math.atan2(this.ty - this.y, this.tx - this.x);
          const speed = Math.random() * 5 + 11;
          this.vx = Math.cos(angle) * speed;
          this.vy = Math.sin(angle) * speed;
          this.exploded = false;
        }
      }

      update() {
        if (!this.exploded) {
          this.x += this.vx;
          this.y += this.vy;
          if (this.vy >= 0 || this.y <= this.ty) {
            this.explode();
          }
        } else {
          this.particles.forEach((p) => p.update());
          this.particles = this.particles.filter((p) => p.alpha > 0);
        }
      }

      explode() {
        this.exploded = true;
        const baseCount = prefersReducedMotion ? 20 : isVictory ? 68 : 48;
        const count = Math.floor(Math.random() * 18) + baseCount;
        const secondaryColor = palette[Math.floor(Math.random() * palette.length)];
        for (let i = 0; i < count; i++) {
          const pColor = i % 3 === 0 ? secondaryColor : this.color;
          this.particles.push(new Particle(this.x, this.y, pColor, isVictory ? 1.1 : 0.95));
        }
      }

      draw(c: CanvasRenderingContext2D) {
        if (!this.exploded) {
          c.save();
          c.fillStyle = this.color;
          c.shadowBlur = 8;
          c.shadowColor = this.color;
          c.beginPath();
          c.arc(this.x, this.y, 3.2, 0, Math.PI * 2);
          c.fill();
          c.restore();
        } else {
          this.particles.forEach((p) => p.draw(c));
        }
      }
    }

    let fireworks: Firework[] = [];
    let pendingWaves = true;

    const spawnBurstWave = (instantCount: number, rocketCount: number) => {
      const safeInstant = prefersReducedMotion ? Math.min(2, instantCount) : instantCount;
      const safeRockets = prefersReducedMotion ? 0 : rocketCount;

      const anchorSpots = [
        [width * 0.18, height * 0.22],
        [width * 0.82, height * 0.22],
        [width * 0.26, height * 0.42],
        [width * 0.74, height * 0.42],
        [width * 0.5, height * 0.16],
        [width * 0.12, height * 0.62],
        [width * 0.88, height * 0.62],
      ];

      for (let i = 0; i < safeInstant; i++) {
        const spot = anchorSpots[i % anchorSpots.length];
        const jitterX = spot[0] + (Math.random() - 0.5) * 90;
        const jitterY = spot[1] + (Math.random() - 0.5) * 60;
        fireworks.push(new Firework(true, jitterX, jitterY));
      }

      for (let i = 0; i < safeRockets; i++) {
        fireworks.push(new Firework(false));
      }
    };

    // Instantaneous burst right when game ends (t = 0ms)
    spawnBurstWave(isVictory ? 6 : 5, isVictory ? 3 : 2);

    const waveTimers: ReturnType<typeof setTimeout>[] = [];
    if (!prefersReducedMotion) {
      waveTimers.push(setTimeout(() => spawnBurstWave(4, 3), 380));
      waveTimers.push(setTimeout(() => spawnBurstWave(3, 2), 900));
      if (isVictory) {
        waveTimers.push(setTimeout(() => spawnBurstWave(4, 2), 1450));
      }
      waveTimers.push(
        setTimeout(() => {
          pendingWaves = false;
        }, isVictory ? 1600 : 1050)
      );
    } else {
      pendingWaves = false;
    }

    const render = () => {
      // Fade previous trails cleanly on a transparent canvas
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      ctx.globalCompositeOperation = 'source-over';
      fireworks.forEach((f) => {
        f.update();
        f.draw(ctx);
      });

      fireworks = fireworks.filter((f) => !f.exploded || f.particles.length > 0);

      if (fireworks.length > 0 || pendingWaves) {
        animationFrameId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      waveTimers.forEach(clearTimeout);
      window.removeEventListener('resize', handleResize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [isVictory, burstKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-screen h-screen pointer-events-none z-50"
    />
  );
};
