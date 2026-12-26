import React, { Component, Suspense, lazy, type ErrorInfo, type ReactNode } from "react";

import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import Home from "./pages/home";
import Sidebar from "./components/dashboard/Sidebar";
import { ConstellationField } from "./shaders/neuform-isolated/NeuformBatchEffects";

import { AuthProvider, useAuth } from "./components/context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import { Loader2 } from "lucide-react";

const AuthPage = lazy(() => import("./pages/auth"));
const Dashboard = lazy(() => import("./pages/dashboard"));
const Notes = lazy(() => import("./pages/note"));
const AIInterview = lazy(() => import("./pages/AiInterview"));
const Quize = lazy(() => import("./pages/quize"));

const RouteFallback = () => (
  <div className="flex min-h-[60vh] w-full items-center justify-center bg-transparent">
    <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
  </div>
);

// Layout for authenticated users
const DashboardLayout = () => {
  return (
    <div className="flex flex-col md:flex-row h-screen bg-transparent">
      <Sidebar />
      <main className="flex-1 overflow-y-auto bg-transparent custom-scrollbar">
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/AIInterview" element={<AIInterview />} />
            <Route path="/quize" element={<Quize />} />
            <Route path="*" element={<Navigate to="/dashboard" />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
};

// Wrapper for Home (auth bypassed for now so both / and /dashboard are directly accessible)
const HomeWrapper = () => {
  const { login } = useAuth();
  return <Home onLogin={login} />;
};

// Main Routing Logic extracted to use AuthContext
const AppRoutes = () => {
  const { isLoading } = useAuth();

  return (
    <div className="relative min-h-screen w-full bg-[#030509] text-slate-100">
      {/* Persistent full-site Particle Drift background */}
      <div className="shader-frame" aria-hidden="true">
        <ConstellationField
          variant="particle-drift"
          mode="dark"
          speed={1.00}
          size={1.00}
          length={1.00}
          density={1.00}
          opacity={1.00}
          hue={0}
          saturation={1.00}
          brightness={1.00}
        />
      </div>

      {/* App Content Layer */}
      <div className="relative z-10 min-h-screen w-full">
        {isLoading ? (
          <div className="flex h-screen w-full items-center justify-center bg-transparent">
            <Loader2 className="h-8 w-8 animate-spin text-teal-400" />
          </div>
        ) : (
          <Router>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Public Home */}
                <Route path="/" element={<HomeWrapper />} />

                {/* Auth Switch Page (with Google Auth + Free Demo Coupon column) */}
                <Route path="/auth" element={<AuthPage />} />

                {/* Protected Dashboard Routes */}
                <Route
                  path="/*"
                  element={
                    <ProtectedRoute>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </Suspense>
          </Router>
        )}
      </div>
    </div>
  );
};

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unexpected UI error" };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Prepify ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#030509] px-6 text-center text-zinc-200">
          <div className="max-w-md rounded-2xl border border-white/10 bg-[#060911]/80 p-6 backdrop-blur-xl">
            <h2 className="text-lg font-semibold text-white">Something went wrong</h2>
            <p className="mt-2 text-sm text-zinc-400">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-200 cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
