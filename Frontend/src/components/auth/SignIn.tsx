import React, { useState, type FormEvent } from "react";
import { Mail, Lock, LogIn } from "lucide-react";
import API from "../../api/api";
import { useAuth } from "../context/AuthContext";
import Button from "../ui/Button";
import { Input } from "../ui/Input";

interface SignInProps {
  onSwitchToSignUp: () => void;
}

const SignIn: React.FC<SignInProps> = ({ onSwitchToSignUp }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const res = await API.post("/auth/login", { email, password });
      login(
        res.data.username || res.data.user?.username || "User",
        res.data.access_token
      );
    } catch (err: any) {
      console.error("Login error:", err);

      let errorMessage = "Login failed.";
      if (err.response?.data?.detail) {
        const detail = err.response.data.detail;
        if (typeof detail === "string") errorMessage = detail;
        else if (Array.isArray(detail)) {
          const first = detail[0];
          errorMessage = `${first.loc.join(" -> ")}: ${first.msg}`;
        }
      }

      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <h2 className="text-heading-1 text-white mb-2 text-center">
        Welcome Back
      </h2>
      <p className="text-body text-slate-400 text-center mb-8">
        Sign in to your Prepify account
      </p>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[13px] px-4 py-3 rounded-md mb-4">
          {error}
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <Input
          label="Email"
          icon={<Mail className="w-4 h-4" />}
          type="text"
          placeholder="username or email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <Input
          label="Password"
          icon={<Lock className="w-4 h-4" />}
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <Button
          type="submit"
          fullWidth
          size="lg"
          isLoading={isLoading}
          leftIcon={<LogIn className="w-4 h-4" />}
        >
          Sign In
        </Button>
      </form>

      <p className="mt-6 text-center text-[14px] text-slate-400">
        Don't have an account?{" "}
        <button
          onClick={onSwitchToSignUp}
          className="text-teal-400 font-medium hover:text-teal-300 transition-premium"
        >
          Sign Up
        </button>
      </p>
    </>
  );
};

export default SignIn;
