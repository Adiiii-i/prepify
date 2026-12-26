import React, { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Mail,
  Lock,
  User as UserIcon,
  Ticket,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import API from "@/api/api";
import { useAuth } from "@/components/context/AuthContext";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, string | number | boolean>
          ) => void;
        };
      };
    };
  }
}

interface AuthSwitchProps {
  initialMode?: "signIn" | "signUp";
  onSuccess?: () => void;
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

export default function AuthSwitch({
  initialMode = "signIn",
  onSuccess,
}: AuthSwitchProps) {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [isSignUp, setIsSignUp] = useState(initialMode === "signUp");

  // Sign In state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Sign Up state
  const [signupUsername, setSignupUsername] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  // Feedback state
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Coupon / Free Demo column state
  const [couponCode, setCouponCode] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponResult, setCouponResult] = useState<{
    valid: boolean;
    code?: string;
    message: string;
  } | null>(null);

  const googleBtnRefSignIn = useRef<HTMLDivElement>(null);
  const googleBtnRefSignUp = useRef<HTMLDivElement>(null);

  const finishAuth = (username: string, token: string) => {
    login(username, token);
    if (onSuccess) onSuccess();
    else navigate("/dashboard");
  };

  // Load Google Identity Services if VITE_GOOGLE_CLIENT_ID is configured
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    const handleGoogleCredential = async (response: { credential: string }) => {
      setError(null);
      setIsLoading(true);
      try {
        const res = await API.post("/auth/google", {
          credential: response.credential,
        });
        finishAuth(res.data.username, res.data.access_token);
      } catch (err: any) {
        const detail = err?.response?.data?.detail;
        setError(typeof detail === "string" ? detail : "Google sign-in failed.");
      } finally {
        setIsLoading(false);
      }
    };

    const initGoogle = () => {
      if (!window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredential,
      });
      if (googleBtnRefSignIn.current) {
        googleBtnRefSignIn.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleBtnRefSignIn.current, {
          theme: "filled_black",
          size: "large",
          shape: "pill",
          text: "continue_with",
          width: 260,
        });
      }
      if (googleBtnRefSignUp.current) {
        googleBtnRefSignUp.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleBtnRefSignUp.current, {
          theme: "filled_black",
          size: "large",
          shape: "pill",
          text: "signup_with",
          width: 260,
        });
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      if (window.google?.accounts?.id) initGoogle();
      else existingScript.addEventListener("load", initGoogle);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, []);

  const handleFallbackGoogleClick = () => {
    setError(
      "Google Sign-In is ready — set GOOGLE_CLIENT_ID in .env and VITE_GOOGLE_CLIENT_ID in Frontend/.env to enable the live OAuth popup."
    );
  };

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const res = await API.post("/auth/login", {
        email: loginEmail,
        password: loginPassword,
      });
      finishAuth(
        res.data.username || res.data.user?.username || "User",
        res.data.access_token
      );
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Login failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await API.post("/auth/register", {
        username: signupUsername,
        email: signupEmail,
        password: signupPassword,
      });
      const loginRes = await API.post("/auth/login", {
        email: signupEmail,
        password: signupPassword,
      });
      finishAuth(
        loginRes.data.username || signupUsername,
        loginRes.data.access_token
      );
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Registration failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyCoupon = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponResult(null);
    try {
      const res = await API.post("/auth/apply-coupon", {
        code: couponCode.trim(),
      });
      localStorage.setItem("demo_coupon", res.data.code);
      setCouponResult({
        valid: true,
        code: res.data.code,
        message: res.data.message,
      });
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setCouponResult({
        valid: false,
        message:
          typeof detail === "string"
            ? detail
            : "Could not validate coupon code.",
      });
    } finally {
      setCouponLoading(false);
    }
  };

  const renderGoogleButton = (ref: React.RefObject<HTMLDivElement | null>) => {
    if (GOOGLE_CLIENT_ID) {
      return <div ref={ref} className="flex justify-center min-h-[42px]" />;
    }
    return (
      <button
        type="button"
        onClick={handleFallbackGoogleClick}
        className="w-full max-w-[300px] flex items-center justify-center gap-2.5 h-11 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-100 text-sm font-medium transition-all cursor-pointer"
      >
        <GoogleLogo />
        Continue with Google
      </button>
    );
  };

  return (
    <div className="auth-switch-shell">
      <style>{`
        .auth-switch-shell,
        .auth-switch-shell * {
          box-sizing: border-box;
        }

        .auth-switch-shell {
          width: 100%;
          min-height: 100vh;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 24px;
        }

        .auth-layout {
          width: 100%;
          max-width: 1180px;
          display: grid;
          grid-template-columns: minmax(0, 1fr) 300px;
          gap: 20px;
          align-items: stretch;
        }

        .auth-container {
          position: relative;
          width: 100%;
          min-height: 560px;
          background: rgba(7, 11, 20, 0.78);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 20px;
          box-shadow: 0 25px 60px rgba(0, 0, 0, 0.5);
          overflow: hidden;
        }

        .auth-forms-container {
          position: absolute;
          width: 100%;
          height: 100%;
          top: 0;
          left: 0;
        }

        .auth-signin-signup {
          position: absolute;
          top: 50%;
          transform: translate(-50%, -50%);
          left: 75%;
          width: 50%;
          transition: 0.9s 0.5s ease-in-out;
          display: grid;
          grid-template-columns: 1fr;
          z-index: 5;
        }

        .auth-form {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          padding: 0 2.75rem;
          transition: all 0.25s 0.5s;
          overflow: hidden;
          grid-column: 1 / 2;
          grid-row: 1 / 2;
          width: 100%;
        }

        .auth-form.sign-up-form {
          opacity: 0;
          z-index: 1;
          pointer-events: none;
        }

        .auth-form.sign-in-form {
          z-index: 2;
          pointer-events: all;
        }

        .auth-title {
          font-size: 1.95rem;
          color: #f8fafc;
          margin-bottom: 6px;
          font-weight: 700;
          letter-spacing: -0.02em;
        }

        .auth-subtitle {
          font-size: 0.875rem;
          color: #94a3b8;
          margin-bottom: 18px;
          text-align: center;
        }

        .auth-input-field {
          max-width: 320px;
          width: 100%;
          background-color: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
          margin: 7px 0;
          height: 48px;
          border-radius: 9999px;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0 18px;
          transition: 0.2s;
        }

        .auth-input-field:focus-within {
          background-color: rgba(255, 255, 255, 0.08);
          border-color: #2dd4bf;
          box-shadow: 0 0 0 3px rgba(45, 212, 191, 0.15);
        }

        .auth-input-field input {
          background: none;
          outline: none;
          border: none;
          font-weight: 500;
          font-size: 0.92rem;
          color: #f1f5f9;
          width: 100%;
        }

        .auth-input-field input::placeholder {
          color: #64748b;
          font-weight: 400;
        }

        .auth-btn {
          width: 100%;
          max-width: 300px;
          background: #f4f4f5;
          border: none;
          outline: none;
          height: 40px;
          border-radius: 10px;
          color: #09090b;
          font-weight: 500;
          margin: 12px 0 8px;
          cursor: pointer;
          transition: 0.18s;
          font-size: 0.85rem;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }

        .auth-btn:hover:not(:disabled) {
          background: #ffffff;
        }

        .auth-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .auth-panels-container {
          position: absolute;
          height: 100%;
          width: 100%;
          top: 0;
          left: 0;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          pointer-events: none;
        }

        .auth-panel {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          z-index: 6;
          padding: 3rem 14%;
        }

        .auth-left-panel {
          pointer-events: all;
        }

        .auth-right-panel {
          pointer-events: none;
        }

        .auth-panel .auth-content {
          color: #fff;
          transition: transform 0.85s ease-in-out, opacity 0.5s ease;
          transition-delay: 0.45s;
        }

        .auth-panel h3 {
          font-weight: 700;
          line-height: 1.2;
          font-size: 1.6rem;
          margin-bottom: 10px;
        }

        .auth-panel p {
          font-size: 0.92rem;
          color: rgba(241, 245, 249, 0.86);
          line-height: 1.55;
          margin-bottom: 20px;
        }

        .auth-btn-outline {
          background: rgba(255, 255, 255, 0.08);
          border: 1.5px solid rgba(255, 255, 255, 0.75);
          border-radius: 9999px;
          color: #fff;
          width: 140px;
          height: 40px;
          font-weight: 600;
          font-size: 0.85rem;
          cursor: pointer;
          transition: 0.25s;
        }

        .auth-btn-outline:hover {
          background: rgba(255, 255, 255, 0.18);
          transform: translateY(-1px);
        }

        .auth-right-panel .auth-content {
          transform: translateX(650px);
          opacity: 0;
        }

        .auth-container.sign-up-mode::before {
          transform: translate(100%, -50%);
          right: 52%;
        }

        .auth-container.sign-up-mode .auth-left-panel .auth-content {
          transform: translateX(-650px);
          opacity: 0;
        }

        .auth-container.sign-up-mode .auth-signin-signup {
          left: 25%;
        }

        .auth-container.sign-up-mode .auth-form.sign-up-form {
          opacity: 1;
          z-index: 2;
          pointer-events: all;
        }

        .auth-container.sign-up-mode .auth-form.sign-in-form {
          opacity: 0;
          z-index: 1;
          pointer-events: none;
        }

        .auth-container.sign-up-mode .auth-right-panel .auth-content {
          transform: translateX(0%);
          opacity: 1;
        }

        .auth-container.sign-up-mode .auth-left-panel {
          pointer-events: none;
        }

        .auth-container.sign-up-mode .auth-right-panel {
          pointer-events: all;
        }

        .auth-container::before {
          content: "";
          position: absolute;
          height: 1800px;
          width: 1800px;
          top: -10%;
          right: 48%;
          transform: translateY(-50%);
          background: linear-gradient(-45deg, #0b1220 0%, #111f3d 55%, #172554 100%);
          border: 1px solid rgba(96, 165, 250, 0.14);
          transition: 1.4s ease-in-out;
          border-radius: 50%;
          z-index: 6;
          opacity: 0.96;
        }

        .auth-divider {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          max-width: 300px;
          margin: 12px 0;
          color: #64748b;
          font-size: 0.78rem;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .auth-divider::before,
        .auth-divider::after {
          content: "";
          flex: 1;
          height: 1px;
          background: rgba(255, 255, 255, 0.12);
        }

        @media (max-width: 980px) {
          .auth-layout {
            grid-template-columns: 1fr;
            max-width: 560px;
          }
        }

        @media (max-width: 720px) {
          .auth-container {
            min-height: 700px;
          }
          .auth-signin-signup,
          .auth-container.sign-up-mode .auth-signin-signup {
            left: 50%;
            width: 100%;
            top: 62%;
          }
          .auth-container.sign-up-mode .auth-signin-signup {
            top: 38%;
          }
          .auth-panels-container {
            grid-template-columns: 1fr;
            grid-template-rows: 1fr 2fr 1fr;
          }
          .auth-panel {
            padding: 1.5rem 8%;
            grid-column: 1 / 2;
          }
          .auth-left-panel {
            grid-row: 1 / 2;
          }
          .auth-right-panel {
            grid-row: 3 / 4;
          }
          .auth-container::before {
            width: 1300px;
            height: 1300px;
            left: 50%;
            right: initial;
            top: initial;
            bottom: 72%;
            transform: translateX(-50%);
          }
          .auth-container.sign-up-mode::before {
            transform: translate(-50%, 100%);
            bottom: 28%;
            right: initial;
          }
          .auth-right-panel .auth-content {
            transform: translateY(250px);
          }
          .auth-container.sign-up-mode .auth-left-panel .auth-content {
            transform: translateY(-250px);
          }
          .auth-form {
            padding: 0 1.5rem;
          }
        }
      `}</style>

      <div className="auth-layout">
        {/* Main Auth Switch Card */}
        <div
          className={
            isSignUp ? "auth-container sign-up-mode" : "auth-container"
          }
        >
          <div className="auth-forms-container">
            <div className="auth-signin-signup">
              {/* Sign In Form */}
              <form className="auth-form sign-in-form" onSubmit={handleSignIn}>
                <h2 className="auth-title">Sign in</h2>
                <p className="auth-subtitle">
                  Welcome back to Prepify
                </p>

                {error && !isSignUp && (
                  <div className="w-full max-w-[320px] mb-2 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="auth-input-field">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="email"
                    placeholder="Email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="auth-input-field">
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="password"
                    placeholder="Password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="auth-btn"
                  disabled={isLoading}
                >
                  {isLoading && !isSignUp ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : null}
                  Login
                </button>

                <div className="auth-divider">or</div>
                {renderGoogleButton(googleBtnRefSignIn)}
              </form>

              {/* Sign Up Form */}
              <form className="auth-form sign-up-form" onSubmit={handleSignUp}>
                <h2 className="auth-title">Sign up</h2>
                <p className="auth-subtitle">
                  Create your Prepify account
                </p>

                {error && isSignUp && (
                  <div className="w-full max-w-[320px] mb-2 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="auth-input-field">
                  <UserIcon className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    placeholder="Username"
                    value={signupUsername}
                    onChange={(e) => setSignupUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="auth-input-field">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="email"
                    placeholder="Email"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="auth-input-field">
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="password"
                    placeholder="Password"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="auth-btn"
                  disabled={isLoading}
                >
                  {isLoading && isSignUp ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : null}
                  Create Account
                </button>

                <div className="auth-divider">or</div>
                {renderGoogleButton(googleBtnRefSignUp)}
              </form>
            </div>
          </div>

          {/* Sliding Overlay Panels */}
          <div className="auth-panels-container">
            <div className="auth-panel auth-left-panel">
              <div className="auth-content">
                <div className="mb-5 flex justify-center">
                  <BrandLogo />
                </div>
                <h3>New here?</h3>
                <p>
                  Practice AI interviews, chat with your notes, and generate
                  smart resume quizzes in seconds.
                </p>
                <button
                  type="button"
                  className="auth-btn-outline"
                  onClick={() => {
                    setError(null);
                    setIsSignUp(true);
                  }}
                >
                  Sign up
                </button>
              </div>
            </div>

            <div className="auth-panel auth-right-panel">
              <div className="auth-content">
                <div className="mb-5 flex justify-center">
                  <BrandLogo />
                </div>
                <h3>One of us?</h3>
                <p>
                  Welcome back! Sign in to continue your prep streak and track
                  your progress.
                </p>
                <button
                  type="button"
                  className="auth-btn-outline"
                  onClick={() => {
                    setError(null);
                    setIsSignUp(false);
                  }}
                >
                  Sign in
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Dedicated Coupon / Free Demo Column */}
        <aside className="bg-[#070b14]/78 backdrop-blur-xl border border-white/12 rounded-[20px] shadow-2xl shadow-black/50 p-6 flex flex-col justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/[0.04] border border-white/[0.1] text-zinc-300 rounded-full px-3 py-1 text-[11px] font-medium mb-4">
              <Ticket className="w-3 h-3 text-[#60A5FA]" />
              Free Demo Coupon
            </div>

            <h3 className="text-[17px] font-semibold text-zinc-100 tracking-[-0.02em] mb-1.5">
              Have a promo code?
            </h3>
            <p className="text-[13px] text-zinc-400 leading-relaxed mb-5">
              Apply a coupon to unlock instant free demo access to AI
              interviews, notes chat, and resume quizzes.
            </p>

            <form onSubmit={handleApplyCoupon} className="space-y-3">
              <div className="flex items-center gap-2 bg-white/[0.03] border border-white/[0.12] rounded-lg px-3 h-10 focus-within:border-white/[0.3] focus-within:bg-white/[0.06] transition-all">
                <Ticket className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) =>
                    setCouponCode(e.target.value.toUpperCase())
                  }
                  placeholder="FREEDEMO"
                  className="bg-transparent outline-none border-none text-[13px] text-zinc-100 placeholder:text-zinc-500 w-full uppercase tracking-wider font-medium"
                />
              </div>

              <button
                type="submit"
                disabled={couponLoading || !couponCode.trim()}
                className="w-full h-10 rounded-lg bg-[#F4F4F5] hover:bg-white disabled:bg-white/[0.05] disabled:text-zinc-500 disabled:border disabled:border-white/[0.08] disabled:cursor-not-allowed text-[#09090B] text-[13px] font-medium transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {couponLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : null}
                Apply Coupon
              </button>
            </form>

            {couponResult && (
              <div
                className={`mt-4 p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  couponResult.valid
                    ? "bg-emerald-500/10 border-emerald-400/30 text-emerald-300"
                    : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                }`}
              >
                {couponResult.valid ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{couponResult.message}</span>
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-white/10">
              <p className="text-[11px] uppercase tracking-widest text-slate-500 mb-2">
                Try Demo Codes
              </p>
              <div className="flex flex-wrap gap-2">
                {["FREEDEMO", "PREPIFYFREE", "DEMO2025"].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCouponCode(code)}
                    className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-teal-500/20 border border-white/10 hover:border-teal-400/40 text-[11px] font-mono text-slate-300 hover:text-teal-200 transition-all cursor-pointer"
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="w-full h-11 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-slate-100 text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {couponResult?.valid ? "Launch Free Demo" : "Continue to Dashboard"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}
