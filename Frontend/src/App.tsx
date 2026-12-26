import React from "react";

import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import Home from "./pages/home";
import AuthPage from "./pages/auth";
import Dashboard from "./pages/dashboard";
import Notes from "./pages/note";
import AIInterview from "./pages/AiInterview";
import Quize from "./pages/quize";
import Sidebar from "./components/dashboard/Sidebar";
import { ConstellationField } from "./shaders/neuform-isolated/NeuformBatchEffects";

import { AuthProvider, useAuth } from "./components/context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import { Loader2 } from "lucide-react";

// Layout for authenticated users
const DashboardLayout = () => {
  return (
    <div className="flex flex-col md:flex-row h-screen bg-transparent">
      <Sidebar />
      <main className="flex-1 overflow-y-auto bg-transparent custom-scrollbar">
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="/AIInterview" element={<AIInterview />} />
          <Route path="/quize" element={<Quize />} />
          <Route path="*" element={<Navigate to="/dashboard" />} />
        </Routes>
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
          </Router>
        )}
      </div>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
};

export default App;
