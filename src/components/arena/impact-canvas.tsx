"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export type ImpactCanvasHandle = {
  burst: (x: number, y: number, power?: number) => void;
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

type Ring = { x: number; y: number; life: number; maxLife: number };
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
        context.strokeStyle = progress > 0.5 ? "#715cff" : "#ff4e32";
        context.lineWidth = 2 * (1 - progress);
        context.beginPath();
        context.arc(ring.x, ring.y, 12 + progress * 86, 0, Math.PI * 2);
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
    burst(x, y, power = 1) {
      const canvas = canvasRef.current as (HTMLCanvasElement & { startImpact?: () => void }) | null;
      if (!canvas) return;
      const reduced = reducedMotionRef.current;
      const count = reduced ? 0 : Math.min(18, Math.round(8 + power * 4));
      const colors = ["#ff4e32", "#ff7b48", "#715cff", "#50d7f2"];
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
          size: 1.6 + Math.random() * 2.8,
          color: colors[index % colors.length],
        });
      }
      if (!reduced) ringsRef.current.push({ x, y, life: 30, maxLife: 30 });
      plusOnesRef.current.push({ x: x + 8, y: y - 8, life: reduced ? 18 : 38, maxLife: reduced ? 18 : 38 });
      particlesRef.current = particlesRef.current.slice(-180);
      ringsRef.current = ringsRef.current.slice(-10);
      plusOnesRef.current = plusOnesRef.current.slice(-16);
      canvas.startImpact?.();
    },
  }));

  return <canvas ref={canvasRef} className="impact-canvas" aria-hidden="true" />;
});
