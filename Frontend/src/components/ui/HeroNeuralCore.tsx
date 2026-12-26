import React, { useEffect, useRef } from "react";

interface Node3D {
  x: number;
  y: number;
  z: number;
  phase: number;
  size: number;
}

export const HeroNeuralCore: React.FC<{ className?: string }> = ({
  className = "",
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let targetRotX = 0.25;
    let targetRotY = 0;
    let rotX = 0.25;
    let rotY = 0;
    let time = 0;

    // Generate Fibonacci sphere nodes for an evenly distributed neural lattice
    const NODE_COUNT = 88;
    const RADIUS = 155;
    const nodes: Node3D[] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < NODE_COUNT; i++) {
      const y = 1 - (i / (NODE_COUNT - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      nodes.push({
        x: Math.cos(theta) * r * RADIUS,
        y: y * RADIUS,
        z: Math.sin(theta) * r * RADIUS,
        phase: Math.random() * Math.PI * 2,
        size: 1.4 + Math.random() * 1.4,
      });
    }

    // Precompute neighbor edges
    const edges: [number, number][] = [];
    for (let i = 0; i < NODE_COUNT; i++) {
      for (let j = i + 1; j < NODE_COUNT; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dz = nodes[i].z - nodes[j].z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 78) {
          edges.push([i, j]);
        }
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      targetRotY = Math.max(-1, Math.min(1, nx)) * 0.55;
      targetRotX = 0.25 + Math.max(-1, Math.min(1, ny)) * 0.35;
    };

    const handleMouseLeave = () => {
      targetRotX = 0.25;
      targetRotY = 0;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);

    const drawOrbitRing = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      tilt: number,
      stroke: string,
      dash: number[] = []
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.beginPath();
      ctx.setLineDash(dash);
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    };

    const render = () => {
      time += 0.008;
      rotY += (targetRotY - rotY) * 0.05;
      rotX += (targetRotX - rotX) * 0.05;

      const angleY = time * 0.65 + rotY;
      const angleX = rotX + Math.sin(time * 0.35) * 0.08;
      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const scaleFactor = Math.min(width, height) / 430;
      const fov = 560;

      // Subtle atmospheric inner core glow (transparent edges, zero corners)
      const glow = ctx.createRadialGradient(
        cx,
        cy,
        0,
        cx,
        cy,
        190 * scaleFactor
      );
      glow.addColorStop(0, "rgba(96, 165, 250, 0.22)");
      glow.addColorStop(0.35, "rgba(59, 130, 246, 0.08)");
      glow.addColorStop(0.7, "rgba(37, 99, 235, 0.02)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 190 * scaleFactor, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting telemetry rings
      drawOrbitRing(
        cx,
        cy,
        195 * scaleFactor,
        56 * scaleFactor,
        -0.28 + Math.sin(time * 0.4) * 0.04,
        "rgba(96, 165, 250, 0.18)",
        [4, 8]
      );
      drawOrbitRing(
        cx,
        cy,
        215 * scaleFactor,
        74 * scaleFactor,
        0.48 + Math.cos(time * 0.3) * 0.04,
        "rgba(244, 244, 245, 0.09)"
      );

      // Project 3D nodes
      const projected = nodes.map((n) => {
        const x1 = n.x * cosY - n.z * sinY;
        const z1 = n.x * sinY + n.z * cosY;
        const y2 = n.y * cosX - z1 * sinX;
        const z2 = n.y * sinX + z1 * cosX;

        const perspective = fov / (fov + z2);
        return {
          x: cx + x1 * perspective * scaleFactor,
          y: cy + y2 * perspective * scaleFactor,
          z: z2,
          scale: perspective,
          pulse: 0.55 + 0.45 * Math.sin(time * 2.4 + n.phase),
          size: n.size,
        };
      });

      // Draw lattice connections
      ctx.lineWidth = 0.7;
      for (const [aIdx, bIdx] of edges) {
        const a = projected[aIdx];
        const b = projected[bIdx];
        const depth = ((a.z + b.z) / 2 + RADIUS) / (RADIUS * 2);
        const alpha = 0.04 + (1 - depth) * 0.2;
        ctx.strokeStyle = `rgba(147, 197, 253, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Draw glowing neural nodes sorted back-to-front
      const sorted = [...projected].sort((a, b) => b.z - a.z);
      for (const p of sorted) {
        const depth = (p.z + RADIUS) / (RADIUS * 2);
        const alpha = 0.22 + (1 - depth) * 0.78;
        const r = p.size * p.scale * scaleFactor * (0.85 + p.pulse * 0.25);

        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle =
          p.pulse > 0.82 && depth < 0.55
            ? `rgba(244, 244, 245, ${alpha.toFixed(3)})`
            : `rgba(96, 165, 250, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Crisp pulsing center voice core
      const coreR = (16 + Math.sin(time * 2.6) * 2.5) * scaleFactor;
      const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 2.4);
      coreGrad.addColorStop(0, "rgba(244, 244, 245, 0.92)");
      coreGrad.addColorStop(0.32, "rgba(96, 165, 250, 0.55)");
      coreGrad.addColorStop(1, "rgba(59, 130, 246, 0)");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 2.4, 0, Math.PI * 2);
      ctx.fill();

      rafId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`block w-full h-full bg-transparent ${className}`}
      aria-label="Interactive AI neural core visualization"
    />
  );
};

export default HeroNeuralCore;
