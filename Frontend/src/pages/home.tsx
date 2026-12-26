import React, { Suspense, lazy, useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Zap,
  FileText,
  Layers,
  BarChart3,
  MessageSquare,
  ArrowRight,
  Menu,
  X,
} from "lucide-react";
import { HeroNeuralCore } from "../components/ui/HeroNeuralCore";
import { AsciiHoverHeadline } from "../components/ui/AsciiHoverHeadline";
import { BrandLogo } from "../components/ui/BrandLogo";
import Button from "../components/ui/Button";

const CinematicFooter = lazy(() =>
  import("../components/ui/motion-footer").then((m) => ({ default: m.CinematicFooter }))
);

interface Feature {
  icon: React.ReactNode;
  title: string;
  description: string;
}

interface Step {
  step: string;
  title: string;
  desc: string;
}

interface AIInterviewPlatformProps {
  onLogin: (username: string, token: string) => void;
}

const HERO_HEADLINE_LINES = ["Master your next", "interview with AI."];

const AIInterviewPlatform: React.FC<AIInterviewPlatformProps> = () => {
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [scrolled, setScrolled] = useState<boolean>(false);

  const openDashboard = () => {
    setIsMenuOpen(false);
    navigate("/dashboard");
  };

  useEffect(() => {
    const handleScroll = (): void => {
      setScrolled(window.scrollY > 32);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const features: Feature[] = [
    {
      icon: <MessageSquare className="w-4 h-4" />,
      title: "Adaptive Question Engine",
      description:
        "Context-aware technical and behavioral questions tailored to your role, stack, and seniority.",
    },
    {
      icon: <Zap className="w-4 h-4" />,
      title: "Real-Time Voice Interviews",
      description:
        "Speak naturally with an AI hiring manager and review transcripts right after each session.",
    },
    {
      icon: <FileText className="w-4 h-4" />,
      title: "Smart Notes & PDF Chat",
      description:
        "Upload lecture notes or documentation and query them directly with grounded citations.",
    },
    {
      icon: <Layers className="w-4 h-4" />,
      title: "Resume-Based Quizzes",
      description:
        "Generate timed multiple-choice assessments directly from your resume or study material.",
    },
    {
      icon: <BarChart3 className="w-4 h-4" />,
      title: "Readiness Dashboard",
      description:
        "Monitor consistency streaks, readiness scores, and skill balance in one focused view.",
    },
  ];

  const steps: Step[] = [
    {
      step: "01",
      title: "Upload your context",
      desc: "Add your resume or study PDFs so every session is grounded in what you actually know.",
    },
    {
      step: "02",
      title: "Run mock sessions",
      desc: "Practice voice interviews, ask questions against your notes, or take timed MCQ sets.",
    },
    {
      step: "03",
      title: "Track & refine",
      desc: "Review your readiness breakdown, daily activity streak, and suggested next steps.",
    },
  ];

  const heroRef = useRef<HTMLDivElement>(null);

  return (
    <div className="w-full min-h-screen bg-transparent text-zinc-100 overflow-x-hidden font-sans">
      {/* Minimal Hairline Navigation */}
      <nav
        className={`fixed top-0 left-0 right-0 w-full z-50 transition-all duration-200 ${
          scrolled
            ? "bg-[#030509]/80 backdrop-blur-xl border-b border-white/[0.07]"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-14">
            <a href="#home" className="inline-flex items-center">
              <BrandLogo />
            </a>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-7">
              {[
                { label: "Features", href: "#features" },
                { label: "About", href: "#about" },
                { label: "How it works", href: "#how-it-works" },
              ].map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className="text-[13px] font-normal text-zinc-400 hover:text-zinc-100 transition-premium rounded-sm"
                >
                  {item.label}
                </a>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsMenuOpen(false);
                  navigate("/auth");
                }}
              >
                Sign in
              </Button>
              <Button size="sm" onClick={openDashboard}>
                Open app
              </Button>
            </div>

            {/* Mobile Menu Button */}
            <button
              type="button"
              aria-label="Toggle menu"
              className="md:hidden p-1.5 rounded-md text-zinc-300 hover:bg-white/[0.06] transition-premium cursor-pointer"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden border-t border-white/[0.08] bg-[#04070e]/95 backdrop-blur-xl">
            <div className="px-5 py-4 space-y-1">
              {[
                { label: "Features", href: "#features" },
                { label: "About", href: "#about" },
                { label: "How it works", href: "#how-it-works" },
              ].map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className="block py-2 px-2 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] text-[13px] transition-premium"
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-3 flex flex-col gap-2">
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    setIsMenuOpen(false);
                    navigate("/auth");
                  }}
                >
                  Sign in
                </Button>
                <Button fullWidth onClick={openDashboard}>
                  Open app
                </Button>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Main Homepage Sections (lifts cleanly to reveal CinematicFooter underneath) */}
      <main className="relative z-10 bg-transparent rounded-b-3xl border-b border-white/[0.09] shadow-[0_30px_80px_rgba(0,0,0,0.85)]">
      {/* Hero Section */}
      <section
        ref={heroRef}
        id="home"
        className="min-h-screen flex items-center pt-20 pb-16 px-5 sm:px-6 lg:px-8 relative overflow-hidden bg-transparent"
      >
        <div className="max-w-6xl mx-auto w-full relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-7 relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-10 -inset-y-12 -z-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(3,5,9,0.88)_0%,rgba(3,5,9,0.58)_55%,rgba(3,5,9,0)_100%)]"
              />

              <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-3 py-1 mb-6">
                <span className="h-1.5 w-1.5 rounded-full bg-[#60A5FA]" />
                <span className="text-[12px] font-medium text-zinc-300 tracking-[-0.01em]">
                  AI interview workspace
                </span>
              </div>

              <AsciiHoverHeadline
                lines={HERO_HEADLINE_LINES}
                className="mb-5"
              />

              <p className="text-[15px] sm:text-[16px] font-normal text-zinc-400 leading-[1.65] max-w-[440px] mb-8">
                Practice voice mock interviews, chat directly with your study
                notes, and generate targeted quizzes from your resume.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  onClick={openDashboard}
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                >
                  Start free
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() =>
                    document
                      .getElementById("features")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                >
                  Explore features
                </Button>
              </div>
            </div>

            {/* Right Interactive Centerpiece (watermark-free, zero corners) */}
            <div className="lg:col-span-5 h-[320px] sm:h-[400px] lg:h-[460px] w-full relative flex items-center justify-center">
              <HeroNeuralCore />
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-24 px-5 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-7">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-500 mb-3">
                About
              </p>
              <h2 className="text-[26px] sm:text-[32px] font-semibold tracking-[-0.025em] text-zinc-100 mb-5 leading-[1.15]">
                Built for focused, realistic preparation.
              </h2>
              <p className="text-[15px] text-zinc-400 leading-[1.7] max-w-[560px]">
                Prepify brings mock interviews, PDF RAG chat, and resume-aware
                assessments into one distraction-free workspace — whether you
                are preparing for your first placement or stepping into a senior
                loop.
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-3 lg:grid-cols-1 gap-3">
              {[
                { value: "2025", label: "Launched" },
                { value: "Voice + RAG", label: "Real-time AI engine" },
                { value: "Free", label: "To get started" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-[#060911]/65 backdrop-blur-xl rounded-xl px-4 py-3.5 border border-white/[0.08]"
                >
                  <div className="text-[18px] font-semibold tracking-[-0.02em] text-zinc-100">
                    {stat.value}
                  </div>
                  <div className="text-[12px] text-zinc-500 mt-0.5">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 px-5 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-12">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-500 mb-3">
              Capabilities
            </p>
            <h2 className="text-[26px] sm:text-[32px] font-semibold tracking-[-0.025em] text-zinc-100 mb-3">
              Everything you need in one place.
            </h2>
            <p className="text-[15px] text-zinc-400 max-w-[480px]">
              Designed to replace scattered tabs with a single calm workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feature, index) => (
              <div
                key={feature.title}
                className={`bg-[#060911]/65 backdrop-blur-xl rounded-xl p-5 border border-white/[0.08] hover:border-white/[0.16] transition-premium ${
                  index === 0 ? "lg:col-span-2" : ""
                }`}
              >
                <div className="h-8 w-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-300 mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-[14px] font-medium text-zinc-100 mb-1.5 tracking-[-0.01em]">
                  {feature.title}
                </h3>
                <p className="text-[13px] text-zinc-400 leading-[1.6]">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24 px-5 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-12">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-500 mb-3">
              Workflow
            </p>
            <h2 className="text-[26px] sm:text-[32px] font-semibold tracking-[-0.025em] text-zinc-100">
              Three simple steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {steps.map((item) => (
              <div
                key={item.step}
                className="bg-[#060911]/65 backdrop-blur-xl border border-white/[0.08] rounded-xl p-5"
              >
                <span className="text-[11px] font-mono text-zinc-500">
                  {item.step}
                </span>
                <h3 className="text-[14px] font-medium text-zinc-100 mt-3 mb-1.5">
                  {item.title}
                </h3>
                <p className="text-[13px] text-zinc-400 leading-[1.6]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
      </main>

      {/* Curtain-Reveal Cinematic Footer */}
      <Suspense fallback={null}>
        <CinematicFooter />
      </Suspense>
    </div>
  );
};

export default AIInterviewPlatform;
