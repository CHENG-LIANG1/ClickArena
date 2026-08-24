"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export type ImpactCanvasHandle = {
  burst: (x: number, y: number, power?: number, tier?: number) => void;
  settle: (x: number, y: number, tier: number) => void;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
};

type Ring = {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
  radius: number;
  width: number;
};
type PlusOne = { x: number; y: number; life: number; maxLife: number };

export const ImpactCanvas = forwardRef<ImpactCanvasHandle>(function ImpactCanvas(_, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ringsRef = useRef<Ring[]>([]);
  const plusOnesRef = useRef<PlusOne[]>([]);
  const frameRef = useRef<number | null>(null);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      reducedMotionRef.current = query.matches;
    };
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);

      particlesRef.current = particlesRef.current.filter((particle) => {
        particle.life -= 1;
        if (particle.life <= 0) return false;
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += 0.08;
        particle.vx *= 0.985;
        const opacity = particle.life / particle.maxLife;
        context.globalAlpha = opacity;
        context.fillStyle = particle.color;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size * opacity, 0, Math.PI * 2);
        context.fill();
        return true;
      });

      ringsRef.current = ringsRef.current.filter((ring) => {
        ring.life -= 1;
        if (ring.life <= 0) return false;
        const progress = 1 - ring.life / ring.maxLife;
        context.globalAlpha = (1 - progress) * 0.8;
        context.strokeStyle = ring.color;
        context.lineWidth = ring.width * (1 - progress);
        context.beginPath();
        context.arc(ring.x, ring.y, 12 + progress * ring.radius, 0, Math.PI * 2);
        context.stroke();
        return true;
      });

      plusOnesRef.current = plusOnesRef.current.filter((label) => {
        label.life -= 1;
        if (label.life <= 0) return false;
        const progress = 1 - label.life / label.maxLife;
        context.globalAlpha = 1 - progress;
        context.fillStyle = "#ffffff";
        context.font = "800 18px var(--font-geist-mono), monospace";
        context.fillText("+1", label.x + progress * 10, label.y - progress * 52);
        return true;
      });

      context.globalAlpha = 1;
      if (particlesRef.current.length || ringsRef.current.length || plusOnesRef.current.length) {
        frameRef.current = requestAnimationFrame(draw);
      } else {
        frameRef.current = null;
      }
    };

    const start = () => {
      if (frameRef.current === null) frameRef.current = requestAnimationFrame(draw);
    };

    (canvas as HTMLCanvasElement & { startImpact?: () => void }).startImpact = start;

    return () => {
      window.removeEventListener("resize", resize);
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  useImperativeHandle(ref, () => ({
    burst(x, y, power = 1, tier = 0) {
      const canvas = canvasRef.current as (HTMLCanvasElement & { startImpact?: () => void }) | null;
      if (!canvas) return;
      const reduced = reducedMotionRef.current;
      const count = reduced ? 0 : Math.min(34, Math.round(8 + power * 4 + tier * 3));
      const palettes = [
        ["#715cff", "#50d7f2"],
        ["#715cff", "#50d7f2", "#ffffff"],
        ["#715cff", "#ff4e8a", "#50d7f2", "#ffffff"],
        ["#ff4e8a", "#ffb020", "#715cff", "#50d7f2", "#ffffff"],
        ["#ffffff", "#ffe14d", "#ff4e32", "#ff4e8a", "#715cff", "#50d7f2"],
      ];
      const colors = palettes[Math.min(4, Math.max(0, tier))];
      for (let index = 0; index < count; index += 1) {
        const angle = (Math.PI * 2 * index) / count + Math.random() * 0.5;
        const speed = 1.7 + Math.random() * 4 * power;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          life: 24 + Math.random() * 16,
          maxLife: 40,
          size: 1.6 + Math.random() * (2.8 + tier * 0.45),
          color: colors[index % colors.length],
        });
      }
      if (!reduced) {
        const ringCount = Math.max(1, Math.min(3, tier));
        for (let index = 0; index < ringCount; index += 1) {
          ringsRef.current.push({
            x,
            y,
            life: 28 + index * 7,
            maxLife: 28 + index * 7,
            color: colors[(index + 1) % colors.length],
            radius: 72 + tier * 18 + index * 18,
            width: 2 + tier * 0.45,
          });
        }
      }
      plusOnesRef.current.push({ x: x + 8, y: y - 8, life: reduced ? 18 : 38, maxLife: reduced ? 18 : 38 });
      particlesRef.current = particlesRef.current.slice(-180);
      ringsRef.current = ringsRef.current.slice(-10);
      plusOnesRef.current = plusOnesRef.current.slice(-16);
      canvas.startImpact?.();
    },
    settle(x, y, tier) {
      const canvas = canvasRef.current as (HTMLCanvasElement & { startImpact?: () => void }) | null;
      if (!canvas) return;
      const reduced = reducedMotionRef.current;
      const strength = Math.max(1, tier);
      const colors = ["#715cff", "#50d7f2", "#ff4e8a", "#ffb020", "#ffffff"];
      if (!reduced) {
        const count = 18 + strength * 10;
        for (let index = 0; index < count; index += 1) {
          const angle = (Math.PI * 2 * index) / count + Math.random() * 0.25;
          const speed = 2.4 + Math.random() * (3.2 + strength * 1.2);
          particlesRef.current.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.2,
            life: 34 + Math.random() * 22,
            maxLife: 56,
            size: 2 + Math.random() * (3 + strength * 0.5),
            color: colors[index % colors.length],
          });
        }
        for (let index = 0; index < Math.min(4, strength + 1); index += 1) {
          ringsRef.current.push({
            x,
            y,
            life: 34 + index * 8,
            maxLife: 34 + index * 8,
            color: colors[index % colors.length],
            radius: 100 + strength * 24 + index * 24,
            width: 2.5 + strength * 0.6,
          });
        }
      }
      particlesRef.current = particlesRef.current.slice(-220);
      ringsRef.current = ringsRef.current.slice(-14);
      canvas.startImpact?.();
    },
  }));

  return <canvas ref={canvasRef} className="impact-canvas" aria-hidden="true" />;
});
