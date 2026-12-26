import React, { useState } from "react";
import { User, Mail, Lock, UserPlus } from "lucide-react";
import API from "../../api/api";
import Button from "../ui/Button";
import { Input } from "../ui/Input";

interface SignUpProps {
  onClose: () => void;
  onSwitchToSignIn: () => void;
  onAuthSuccess: (username: string, token: string) => void;
}

const SignUp: React.FC<SignUpProps> = ({ onSwitchToSignIn, onAuthSuccess }) => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirm) {
      return setError("Passwords do not match.");
    }

    setIsLoading(true);
    try {
      await API.post("/auth/register", { username, email, password });
      const loginResponse = await API.post("/auth/login", { email, password });
      const { access_token, username: loggedInUser } = loginResponse.data;
      onAuthSuccess(loggedInUser, access_token);
    } catch (err: any) {
      console.error("Registration/Login error:", err);

      let errorMessage = "Registration failed";
      if (err.response && err.response.data && err.response.data.detail) {
        errorMessage = err.response.data.detail;
      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <h2 className="text-heading-1 text-white mb-2 text-center">
        Create Your Account
      </h2>
      <p className="text-body text-slate-400 text-center mb-8">
        Start practicing smarter with Prepify
      </p>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[13px] px-4 py-3 rounded-md mb-4">
          {error}
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <Input
          label="Username"
          icon={<User className="w-4 h-4" />}
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />

        <Input
          label="Email"
          icon={<Mail className="w-4 h-4" />}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <Input
          label="Password"
          icon={<Lock className="w-4 h-4" />}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <Input
          label="Confirm Password"
          icon={<Lock className="w-4 h-4" />}
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />

        <Button
          type="submit"
          fullWidth
          size="lg"
          isLoading={isLoading}
          leftIcon={<UserPlus className="w-4 h-4" />}
        >
          Sign Up
        </Button>
      </form>

      <p className="mt-6 text-center text-[14px] text-slate-400">
        Already have an account?{" "}
        <button
          onClick={onSwitchToSignIn}
          className="text-teal-400 font-medium hover:text-teal-300 transition-premium"
        >
          Sign In
        </button>
      </p>
    </>
  );
};

export default SignUp;
