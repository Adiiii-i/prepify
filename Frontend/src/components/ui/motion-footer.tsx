import * as React from "react";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, ArrowUp, Brain, FileText, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/ui/BrandLogo";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const STYLES = `
.cinematic-footer-wrapper {
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;

  --cf-fg: #f4f4f5;
  --cf-muted: #a1a1aa;
  --cf-bg: #030509;
  --cf-accent: #60a5fa;
  --cf-accent-2: #3b82f6;
  --cf-border: rgba(255, 255, 255, 0.09);
  --cf-pill-1: rgba(255, 255, 255, 0.05);
  --cf-pill-2: rgba(255, 255, 255, 0.015);
  --cf-pill-1-hover: rgba(255, 255, 255, 0.11);
  --cf-pill-2-hover: rgba(255, 255, 255, 0.04);
}

@keyframes footer-breathe {
  0% { transform: translate(-50%, -50%) scale(1); opacity: 0.55; }
  100% { transform: translate(-50%, -50%) scale(1.12); opacity: 0.95; }
}

@keyframes footer-scroll-marquee {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

.animate-footer-breathe {
  animation: footer-breathe 8s ease-in-out infinite alternate;
}

.animate-footer-scroll-marquee {
  animation: footer-scroll-marquee 38s linear infinite;
}

.footer-bg-grid {
  background-size: 56px 56px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.028) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.028) 1px, transparent 1px);
  mask-image: linear-gradient(to bottom, transparent, black 28%, black 72%, transparent);
  -webkit-mask-image: linear-gradient(to bottom, transparent, black 28%, black 72%, transparent);
}

.footer-aurora {
  background: radial-gradient(
    circle at 50% 50%,
    rgba(96, 165, 250, 0.18) 0%,
    rgba(37, 99, 235, 0.1) 42%,
    transparent 72%
  );
}

.footer-glass-pill {
  background: linear-gradient(145deg, var(--cf-pill-1) 0%, var(--cf-pill-2) 100%);
  box-shadow:
    0 12px 32px -12px rgba(0, 0, 0, 0.75),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  border: 1px solid var(--cf-border);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.footer-glass-pill:hover {
  background: linear-gradient(145deg, var(--cf-pill-1-hover) 0%, var(--cf-pill-2-hover) 100%);
  border-color: rgba(255, 255, 255, 0.22);
  box-shadow:
    0 20px 44px -14px rgba(0, 0, 0, 0.85),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.footer-giant-bg-text {
  font-size: clamp(110px, 21vw, 310px);
  line-height: 0.78;
  font-weight: 800;
  letter-spacing: -0.055em;
  color: transparent;
  -webkit-text-stroke: 1px rgba(255, 255, 255, 0.055);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.09) 0%, transparent 65%);
  -webkit-background-clip: text;
  background-clip: text;
}

.footer-text-glow {
  background: linear-gradient(180deg, #f4f4f5 0%, rgba(161, 161, 170, 0.6) 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  filter: drop-shadow(0 0 28px rgba(96, 165, 250, 0.14));
}
`;

export type MagneticButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    as?: React.ElementType;
  };

const MagneticButton = React.forwardRef<HTMLElement, MagneticButtonProps>(
  ({ className, children, as: Component = "button", ...props }, forwardedRef) => {
    const localRef = useRef<HTMLElement>(null);

    useEffect(() => {
      if (typeof window === "undefined") return;
      const element = localRef.current;
      if (!element) return;

      const ctx = gsap.context(() => {
        const handleMouseMove = (e: MouseEvent) => {
          const rect = element.getBoundingClientRect();
          const x = e.clientX - rect.left - rect.width / 2;
          const y = e.clientY - rect.top - rect.height / 2;

          gsap.to(element, {
            x: x * 0.35,
            y: y * 0.35,
            rotationX: -y * 0.12,
            rotationY: x * 0.12,
            scale: 1.04,
            ease: "power2.out",
            duration: 0.35,
          });
        };

        const handleMouseLeave = () => {
          gsap.to(element, {
            x: 0,
            y: 0,
            rotationX: 0,
            rotationY: 0,
            scale: 1,
            ease: "elastic.out(1, 0.35)",
            duration: 1.0,
          });
        };

        element.addEventListener("mousemove", handleMouseMove as EventListener);
        element.addEventListener("mouseleave", handleMouseLeave);

        return () => {
          element.removeEventListener("mousemove", handleMouseMove as EventListener);
          element.removeEventListener("mouseleave", handleMouseLeave);
        };
      }, element);

      return () => ctx.revert();
    }, []);

    return (
      <Component
        ref={(node: HTMLElement) => {
          (localRef as React.MutableRefObject<HTMLElement | null>).current = node;
          if (typeof forwardedRef === "function") forwardedRef(node);
          else if (forwardedRef) {
            (forwardedRef as React.MutableRefObject<HTMLElement | null>).current = node;
          }
        }}
        className={cn("cursor-pointer", className)}
        {...props}
      >
        {children}
      </Component>
    );
  }
);
MagneticButton.displayName = "MagneticButton";

const MarqueeItem = () => (
  <div className="flex items-center space-x-10 px-5">
    <span>Voice Mock Interviews</span>
    <span className="text-[#60A5FA]/70">✦</span>
    <span>Smart PDF Chat</span>
    <span className="text-zinc-500">✦</span>
    <span>Resume-Aware Quizzes</span>
    <span className="text-[#60A5FA]/70">✦</span>
    <span>AI Evaluation Scores</span>
    <span className="text-zinc-500">✦</span>
    <span>Consistency Streaks</span>
    <span className="text-[#60A5FA]/70">✦</span>
  </div>
);

export function CinematicFooter() {
  const navigate = useNavigate();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const giantTextRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !wrapperRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        giantTextRef.current,
        { y: "8vh", scale: 0.9, opacity: 0 },
        {
          y: "0vh",
          scale: 1,
          opacity: 1,
          ease: "power1.out",
          scrollTrigger: {
            trigger: wrapperRef.current,
            start: "top 85%",
            end: "bottom bottom",
            scrub: 1,
          },
        }
      );

      gsap.fromTo(
        [headingRef.current, linksRef.current],
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          stagger: 0.12,
          ease: "power3.out",
          scrollTrigger: {
            trigger: wrapperRef.current,
            start: "top 55%",
            end: "bottom bottom",
            scrub: 1,
          },
        }
      );
    }, wrapperRef);

    return () => ctx.revert();
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />

      {/* Curtain Reveal Wrapper — clips the fixed footer strictly to this zone */}
      <div
        ref={wrapperRef}
        className="relative h-[88vh] min-h-[600px] w-full"
        style={{ clipPath: "polygon(0% 0, 100% 0%, 100% 100%, 0 100%)" }}
      >
        <footer className="fixed bottom-0 left-0 flex h-[88vh] min-h-[600px] w-full flex-col justify-between overflow-hidden bg-[#030509]/88 backdrop-blur-sm text-zinc-100 cinematic-footer-wrapper">
          {/* Ambient Aurora & Subtle Grid */}
          <div className="footer-aurora absolute left-1/2 top-1/2 h-[56vh] w-[76vw] -translate-x-1/2 -translate-y-1/2 animate-footer-breathe rounded-[50%] blur-[90px] pointer-events-none z-0" />
          <div className="footer-bg-grid absolute inset-0 z-0 pointer-events-none" />

          {/* Giant Parallax Background Wordmark */}
          <div
            ref={giantTextRef}
            className="footer-giant-bg-text absolute -bottom-[3vh] left-1/2 -translate-x-1/2 whitespace-nowrap z-0 pointer-events-none select-none"
          >
            PREPIFY
          </div>

          {/* 1. Diagonal Sleek Marquee */}
          <div className="absolute top-12 left-0 w-full overflow-hidden border-y border-white/[0.08] bg-[#030509]/65 backdrop-blur-md py-3.5 z-10 -rotate-2 scale-110 shadow-2xl">
            <div className="flex w-max animate-footer-scroll-marquee text-[11px] md:text-xs font-medium tracking-[0.28em] text-zinc-400 uppercase">
              <MarqueeItem />
              <MarqueeItem />
            </div>
          </div>

          {/* 2. Main Center CTA Content */}
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 mt-16 w-full max-w-4xl mx-auto">
            <h2
              ref={headingRef}
              className="text-4xl sm:text-6xl md:text-7xl font-semibold footer-text-glow tracking-[-0.04em] mb-10 text-center"
            >
              Ready to begin?
            </h2>

            <div ref={linksRef} className="flex flex-col items-center gap-4 w-full">
              {/* Primary Magnetic Action Pills */}
              <div className="flex flex-wrap justify-center gap-3 w-full">
                <MagneticButton
                  as="button"
                  onClick={() => navigate("/dashboard")}
                  className="bg-[#F4F4F5] hover:bg-white text-[#09090B] px-7 py-3.5 rounded-full font-medium text-[13.5px] flex items-center gap-2 transition-colors shadow-xl shadow-black/40"
                >
                  Open Workspace
                  <ArrowRight className="w-4 h-4" />
                </MagneticButton>

                <MagneticButton
                  as="button"
                  onClick={() => navigate("/AIInterview")}
                  className="footer-glass-pill px-7 py-3.5 rounded-full text-zinc-200 hover:text-white font-medium text-[13.5px] flex items-center gap-2.5"
                >
                  <Brain className="w-4 h-4 text-[#60A5FA]" />
                  AI Interview
                </MagneticButton>
              </div>

              {/* Secondary Magnetic Links */}
              <div className="flex flex-wrap justify-center gap-2.5 md:gap-3 w-full mt-1">
                <MagneticButton
                  as="button"
                  onClick={() => navigate("/notes")}
                  className="footer-glass-pill px-5 py-2.5 rounded-full text-zinc-400 hover:text-zinc-100 font-medium text-xs flex items-center gap-2"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Notes Chat
                </MagneticButton>
                <MagneticButton
                  as="button"
                  onClick={() => navigate("/quize")}
                  className="footer-glass-pill px-5 py-2.5 rounded-full text-zinc-400 hover:text-zinc-100 font-medium text-xs flex items-center gap-2"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Resume Quiz
                </MagneticButton>
                <MagneticButton
                  as="button"
                  onClick={() => navigate("/auth")}
                  className="footer-glass-pill px-5 py-2.5 rounded-full text-zinc-400 hover:text-zinc-100 font-medium text-xs"
                >
                  Sign In
                </MagneticButton>
              </div>
            </div>
          </div>

          {/* 3. Bottom Bar */}
          <div className="relative z-20 w-full pb-7 px-6 md:px-12 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="text-zinc-500 text-[11px] font-medium tracking-[0.14em] uppercase order-2 md:order-1">
              © {new Date().getFullYear()} Prepify · All rights reserved
            </div>

            <div className="footer-glass-pill px-4 py-2 rounded-full flex items-center gap-2.5 order-1 md:order-2">
              <BrandMark className="h-5 w-5 rounded-md" />
              <span className="text-zinc-400 text-[11px] font-medium tracking-wider uppercase">
                AI Interview Workspace
              </span>
            </div>

            <MagneticButton
              as="button"
              type="button"
              aria-label="Scroll back to top"
              onClick={scrollToTop}
              className="w-10 h-10 rounded-full footer-glass-pill flex items-center justify-center text-zinc-400 hover:text-white group order-3"
            >
              <ArrowUp className="w-4 h-4 transform group-hover:-translate-y-0.5 transition-transform duration-200" />
            </MagneticButton>
          </div>
        </footer>
      </div>
    </>
  );
}

export default CinematicFooter;
