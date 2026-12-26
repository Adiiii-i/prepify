import React, { useEffect, useRef } from "react";

const FONT_STACK = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", "Segoe UI", sans-serif`;

interface AsciiHoverHeadlineProps {
  lines: string[];
  className?: string;
}

type Pt = {
  x: number;
  y: number;
  localRatio: number; // 0 (top of its line) -> 1 (bottom of its line)
  top: boolean;
  g: string;
  ox: number;
  oy: number;
  rv: number;
};

type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: string;
  life: number;
};

export const AsciiHoverHeadline: React.FC<AsciiHoverHeadlineProps> = ({
  lines,
  className = "",
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const glyphs = "+*=#%-:.";
    const stray = "01[]{}<>?=@*.|";
    const reduce =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const BLEND = 0.42;
    const FADE_END = 0.94;
    const INTRO_MS = 1800;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let cell = 4;
    let fontSize = 54;
    let lineHeight = 62;
    let pts: Pt[] = [];
    let sparks: Spark[] = [];
    let solid: HTMLCanvasElement | null = null;
    let work: HTMLCanvasElement | null = null;
    let wx: CanvasRenderingContext2D | null = null;

    const ptr = {
      x: -9999,
      y: -9999,
      sx: -9999,
      sy: -9999,
      on: false,
      h: 0,
      lx: 0,
      ly: 0,
    };

    let introStart: number | null = reduce ? -1e9 : null;
    let raf = 0;
    let disposed = false;
    let built = false;

    const getFont = (sz: number) => `600 ${sz}px ${FONT_STACK}`;

    function computeSize(containerW: number) {
      // Gently enlarged scale so the ASCII dissolve and hover cutout read clearly
      let fs = containerW < 420 ? 38 : containerW < 540 ? 48 : 64;
      const measureCtx = document.createElement("canvas").getContext("2d")!;
      measureCtx.font = getFont(fs);
      const maxLineW = Math.max(
        ...lines.map((ln) => measureCtx.measureText(ln).width)
      );
      if (maxLineW > containerW - 4 && maxLineW > 0) {
        fs = Math.max(26, Math.floor((fs * (containerW - 4)) / maxLineW));
      }
      const lh = Math.round(fs * 1.18);
      return { fs, lh, totalH: lh * lines.length + 12 };
    }

    function build() {
      const rect = wrap!.getBoundingClientRect();
      const nw = Math.floor(rect.width);
      if (nw < 20) return;

      const { fs, lh, totalH } = computeSize(nw);
      fontSize = fs;
      lineHeight = lh;
      W = nw;
      H = totalH;

      wrap!.style.height = `${H}px`;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.max(1, Math.round(W * dpr));
      const bh = Math.max(1, Math.round(H * dpr));

      canvas!.width = bw;
      canvas!.height = bh;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      cell = fontSize >= 56 ? 4.6 : fontSize >= 46 ? 4.1 : 3.6;

      // Offscreen mask canvas at CSS resolution to sample glyph pixels
      const mask = document.createElement("canvas");
      mask.width = W;
      mask.height = H;
      const mx = mask.getContext("2d")!;
      mx.font = getFont(fontSize);
      mx.textBaseline = "alphabetic";
      mx.fillStyle = "#fff";

      const lineMetrics = lines.map((ln, idx) => {
        const m = mx.measureText(ln);
        const asc = m.actualBoundingBoxAscent || fontSize * 0.72;
        const desc = m.actualBoundingBoxDescent || fontSize * 0.16;
        const baseline = idx * lineHeight + asc + (lineHeight - asc - desc) * 0.4;
        const topY = baseline - asc;
        const bottomY = baseline + desc;
        return { text: ln, baseline, topY, bottomY };
      });

      for (const lm of lineMetrics) {
        mx.fillText(lm.text, 0, lm.baseline);
      }

      const data = mx.getImageData(0, 0, W, H).data;
      pts = [];
      const stepX = Math.max(2.4, cell * 0.72);
      const stepY = Math.max(2.6, cell * 0.85);

      for (let y = 0; y < H; y += stepY) {
        const lm =
          lineMetrics.find((m) => y >= m.topY - 2 && y <= m.bottomY + 2) ||
          lineMetrics[Math.min(lineMetrics.length - 1, Math.floor(y / lineHeight))];
        const lineSpan = Math.max(1, lm.bottomY - lm.topY);
        const localRatio = Math.min(1, Math.max(0, (y - lm.topY) / lineSpan));

        for (let x = 0; x < W; x += stepX) {
          const px = Math.min(W - 1, x | 0);
          const py = Math.min(H - 1, y | 0);
          const alpha = data[(py * W + px) * 4 + 3];
          if (alpha > 105) {
            pts.push({
              x,
              y,
              localRatio,
              top: localRatio < BLEND,
              g: glyphs[(Math.random() * glyphs.length) | 0],
              ox: 0,
              oy: 0,
              rv: (x / Math.max(1, W)) * 0.48 + Math.random() * 0.18,
            });
          }
        }
      }

      // Solid silver -> soft periwinkle gradient canvas (dissolving at each line's lower edge)
      solid = document.createElement("canvas");
      solid.width = bw;
      solid.height = bh;
      const sx = solid.getContext("2d")!;
      sx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sx.font = getFont(fontSize);
      sx.textBaseline = "alphabetic";

      for (const lm of lineMetrics) {
        const gr = sx.createLinearGradient(0, lm.topY, 0, lm.bottomY);
        gr.addColorStop(0, "#f4f7ff");
        gr.addColorStop(0.4, "#dde6ff");
        gr.addColorStop(0.58, "rgba(186, 204, 245, 0.88)");
        gr.addColorStop(0.78, "rgba(140, 168, 232, 0.52)");
        gr.addColorStop(0.94, "rgba(110, 140, 224, 0.24)");
        gr.addColorStop(1, "rgba(96, 130, 218, 0.08)");
        sx.fillStyle = gr;
        sx.fillText(lm.text, 0, lm.baseline);
      }

      work = document.createElement("canvas");
      work.width = bw;
      work.height = bh;
      wx = work.getContext("2d")!;
      wx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sparks = [];
      built = true;
    }

    const ease = (v: number) => 1 - Math.pow(1 - v, 3);

    function frame(t: number) {
      raf = 0;
      if (disposed) return;
      if (!built || !solid || !work || !wx) {
        build();
        if (!built || !solid || !work || !wx) {
          if (!reduce) raf = requestAnimationFrame(frame);
          return;
        }
      }

      if (introStart === null) introStart = t;
      const ip = Math.min(1, Math.max(0, (t - introStart) / INTRO_MS));
      const wp = ease(Math.min(1, Math.max(0, (ip - 0.25) / 0.75)));
      const front = -W * 0.15 + wp * W * 1.35;
      const soft = W * 0.14;

      ptr.sx += (ptr.x - ptr.sx) * 0.22;
      ptr.sy += (ptr.y - ptr.sy) * 0.22;
      ptr.h += ((ptr.on && ip >= 1 ? 1 : 0) - ptr.h) * 0.1;

      const R = Math.max(62, W * 0.17) * (0.45 + 0.55 * ptr.h);
      const hov = ptr.h > 0.01;

      ctx!.clearRect(0, 0, W, H);

      // 1. Solid text layer (with wipe intro + hover radial cutout)
      if (ip > 0) {
        if (hov || wp < 1) {
          wx.save();
          wx.setTransform(1, 0, 0, 1, 0, 0);
          wx.clearRect(0, 0, work.width, work.height);
          wx.drawImage(solid, 0, 0);
          wx.restore();

          if (wp < 1) {
            wx.globalCompositeOperation = "destination-in";
            const wipe = wx.createLinearGradient(front - soft, 0, front, 0);
            wipe.addColorStop(0, "rgba(0,0,0,1)");
            wipe.addColorStop(1, "rgba(0,0,0,0)");
            wx.fillStyle = wipe;
            wx.fillRect(0, 0, W, H);
          }

          if (hov) {
            wx.globalCompositeOperation = "destination-out";
            const hole = wx.createRadialGradient(ptr.sx, ptr.sy, 0, ptr.sx, ptr.sy, R);
            for (let i = 0; i <= 10; i++) {
              const s = i / 10;
              const f = 1 - s;
              const e = f * f * (3 - 2 * f);
              hole.addColorStop(s, `rgba(0,0,0,${(ptr.h * 0.96 * e).toFixed(3)})`);
            }
            wx.fillStyle = hole;
            wx.fillRect(0, 0, W, H);
          }

          wx.globalCompositeOperation = "source-over";
          ctx!.drawImage(work, 0, 0, W, H);
        } else {
          ctx!.drawImage(solid, 0, 0, W, H);
        }
      }

      // 2. Interactive ASCII glyph dissolve & hover scramble layer
      ctx!.font = `500 ${Math.max(4, cell * 1.15)}px ui-monospace, "JetBrains Mono", monospace`;
      const sweep = ((t / 5300) % 1) * (W * 1.6) - W * 0.3;

      for (const p of pts) {
        const age = ip - p.rv;
        if (age <= 0) continue;
        const arrive = Math.min(1, age / 0.14);
        const fresh = 1 - arrive;

        let near = 0;
        if (hov) {
          const dx = p.x - ptr.sx;
          const dy = p.y - ptr.sy;
          const dd = Math.hypot(dx, dy);
          const f = Math.max(0, 1 - dd / R);
          near = f * f * (3 - 2 * f) * ptr.h;
          const push = near * near * cell * 2.2;
          const k = dd || 1;
          p.ox += ((dx / k) * push - p.ox) * 0.22;
          p.oy += ((dy / k) * push - p.oy) * 0.22;
        } else {
          p.ox *= 0.85;
          p.oy *= 0.85;
        }

        if (p.top) {
          const edge =
            wp < 1 ? Math.max(0, 1 - Math.abs(p.x - (front - soft * 0.3)) / soft) : 0;
          const show = Math.max(near, edge * 0.9, fresh * 0.85);
          if (show <= 0.02) continue;
          if (Math.random() < 0.16 * show + fresh * 0.5) {
            p.g = glyphs[(Math.random() * glyphs.length) | 0];
          }
          ctx!.fillStyle = `rgba(${Math.round(190 + show * 40)},${Math.round(
            210 + show * 32
          )},255,${Math.min(1, show * 1.25)})`;
          ctx!.fillText(p.g, p.x + p.ox, p.y + p.oy + cell * 0.7);
          continue;
        }

        const lit =
          Math.max(0, 1 - Math.abs(p.x - sweep) / (W * 0.18)) * (ip >= 1 ? 1 : 0);
        const r0 = Math.min(
          1,
          Math.max(0, (p.localRatio - BLEND) / (FADE_END - BLEND))
        );
        const ramp = r0 * r0 * (3 - 2 * r0);
        const glow = Math.max(lit * 0.65, near, fresh);
        const a = Math.min(
          1,
          ((0.78 + lit * 0.25) * ramp + near * 0.72 + fresh * 0.6) * arrive +
            fresh * 0.35
        );
        ctx!.fillStyle = `rgba(${Math.round(96 + glow * 135)},${Math.round(
          140 + glow * 95
        )},${Math.round(230 + glow * 25)},${a})`;

        if (
          (lit > 0.4 && Math.random() < 0.05) ||
          Math.random() < 0.14 * near + fresh * 0.55
        ) {
          p.g = glyphs[(Math.random() * glyphs.length) | 0];
        }
        ctx!.fillText(p.g, p.x + p.ox, p.y + p.oy + cell * 0.7);
      }

      // 3. Soft drifting blue beam glint across top of text
      if (ip > 0) {
        const bx = W * (0.5 + 0.18 * Math.sin(t / 4200));
        const bw = W * 0.28;
        const bi = Math.min(1, ip * 1.4);
        ctx!.save();
        ctx!.globalCompositeOperation = "source-atop";
        const tint = ctx!.createRadialGradient(bx, -H * 0.2, 0, bx, -H * 0.2, bw * 1.5);
        tint.addColorStop(0, `rgba(150, 190, 255, ${0.42 * bi})`);
        tint.addColorStop(0.5, `rgba(96, 165, 250, ${0.2 * bi})`);
        tint.addColorStop(1, "rgba(96, 165, 250, 0)");
        ctx!.fillStyle = tint;
        ctx!.fillRect(0, 0, W, H);
        ctx!.restore();
      }

      // 4. Cursor trailing glyph sparks
      ctx!.font = `500 ${Math.max(8, cell * 2)}px ui-monospace, "JetBrains Mono", monospace`;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy -= 0.03;
        s.life -= 0.022;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx!.fillStyle = `rgba(191, 219, 254, ${(s.life * 0.75).toFixed(3)})`;
        ctx!.fillText(s.g, s.x, s.y);
      }

      if (!reduce) raf = requestAnimationFrame(frame);
    }

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const inside =
        px >= -16 && py >= -16 && px <= r.width + 16 && py <= r.height + 16;
      if (inside && !ptr.on) {
        ptr.sx = px;
        ptr.sy = py;
      }
      ptr.on = inside;
      ptr.x = px;
      ptr.y = py;

      if (inside) {
        const speed = Math.hypot(px - ptr.lx, py - ptr.ly);
        if (speed > 3 && sparks.length < 40 && Math.random() < 0.65) {
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.random() * 20;
          sparks.push({
            x: px + Math.cos(ang) * dist,
            y: py + Math.sin(ang) * dist,
            vx: (Math.random() - 0.5) * 0.8,
            vy: (Math.random() - 0.5) * 0.8,
            g: stray[(Math.random() * stray.length) | 0],
            life: 1,
          });
        }
      }
      ptr.lx = px;
      ptr.ly = py;
    };

    const onLeave = () => {
      ptr.on = false;
    };

    let ro: ResizeObserver | null = null;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    build();
    if (reduce) {
      requestAnimationFrame(frame);
    } else {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", onLeave);
      raf = requestAnimationFrame(frame);
    }

    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          const rect = wrap.getBoundingClientRect();
          if (Math.floor(rect.width) !== W) {
            build();
            if (reduce) requestAnimationFrame(frame);
          }
        }, 80);
      });
      ro.observe(wrap);
    }

    if (document.fonts) {
      document.fonts.ready.then(() => {
        if (!disposed) {
          build();
          if (reduce) requestAnimationFrame(frame);
        }
      });
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      ro?.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [lines]);

  return (
    <div
      ref={wrapRef}
      className={`relative w-full select-none ${className}`}
      style={{ minHeight: "100px" }}
    >
      <h1 className="sr-only">{lines.join(" ")}</h1>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block w-full h-full cursor-default"
      />
    </div>
  );
};

export default AsciiHoverHeadline;
