import { useEffect, useRef } from "react";

export function UnderwaterMotes({ startYRatio = 0.52, className = "" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
      return undefined;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return undefined;

    let ctx = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      return undefined;
    }
    if (!ctx) return undefined;

    let rafId = 0;
    let w = 0;
    let h = 0;
    const pointer = { x: -9999, y: -9999 };

    const motes = Array.from({ length: 52 }, () => ({
      x: Math.random(),
      y: startYRatio + Math.random() * (1 - startYRatio),
      vy: -(0.00018 + Math.random() * 0.00035),
      vx: (Math.random() - 0.5) * 0.00014,
      r: 0.7 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
      warm: Math.random() > 0.78
    }));

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function onMove(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });

    let t = 0;
    function draw() {
      if (!document.hidden) {
        t += 0.015;
        ctx.clearRect(0, 0, w, h);

        for (const m of motes) {
          m.x += m.vx + Math.sin(t + m.phase) * 0.00008;
          m.y += m.vy;

          if (m.y < startYRatio + 0.01) {
            m.y = 0.99;
            m.x = Math.random();
          }
          if (m.x < 0) m.x = 1;
          if (m.x > 1) m.x = 0;

          let px = m.x * w;
          let py = m.y * h;

          const dx = px - pointer.x;
          const dy = py - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d > 1 && d < 120) {
            const push = (1 - d / 120) * 14;
            px += (dx / d) * push;
            py += (dy / d) * push;
          }

          const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 + m.phase));
          ctx.beginPath();
          ctx.arc(px, py, m.r, 0, Math.PI * 2);
          ctx.fillStyle = m.warm
            ? `rgba(242, 232, 212, ${pulse.toFixed(3)})`
            : `rgba(116, 224, 212, ${pulse.toFixed(3)})`;
          ctx.fill();
        }
      }
      rafId = window.requestAnimationFrame(draw);
    }

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, [startYRatio]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
