import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import YearlyStreak from "../components/dashboard/YearlyStreak";
import FeedbackScore from "../components/dashboard/FeedBackScore";
import SkillRadarChart from "../components/dashboard/SkillRadarChart";
import { generateYearlyStreakData } from "../utils/generateYearlyStreakData";
import { getCached, setCached } from "../utils/cache";
import { useAuth } from "../components/context/AuthContext";
import API from "../api/api";
import Button from "../components/ui/Button";
import {
  FileText,
  MessageSquare,
  Calendar,
  Brain,
  CheckSquare,
  ArrowUpRight,
  Loader2,
} from "lucide-react";

interface DashboardStats {
  username: string;
  notes_count: number;
  sessions_count: number;
  messages_count: number;
  interviews_count?: number;
  quizzes_count?: number;
  avg_quiz_pct?: number | null;
  readiness?: {
    confidence: number;
    clarity: number;
    accuracy: number;
    speed: number;
    is_real: boolean;
  };
  active_days_last_30: number;
  recent_activity: {
    id: string | number;
    type: string;
    title: string;
    date: string | null;
  }[];
}

const Dashboard = () => {
  const navigate = useNavigate();
  const { username } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(() =>
    getCached<DashboardStats | null>("dashboard_stats", null)
  );
  const [streakData, setStreakData] = useState<any[]>(() => {
    const cached = getCached<any>("dashboard_stats", null);
    return generateYearlyStreakData(cached?.yearly_streak || {});
  });
  const [syncing, setSyncing] = useState<boolean>(() => !getCached("dashboard_stats", null));

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await API.get("/dashboard/stats");
        if (res.data && typeof res.data === "object" && typeof res.data.notes_count === "number") {
          setStats(res.data);
          setCached("dashboard_stats", res.data);
          if (res.data.yearly_streak) {
            setStreakData(generateYearlyStreakData(res.data.yearly_streak));
          }
        }
      } catch (err) {
        console.error("Failed to fetch dashboard stats:", err);
      } finally {
        setSyncing(false);
      }
    };
    fetchStats();
  }, []);

  const radarData = [
    { skill: "Notes", value: stats ? Math.min(stats.notes_count * 12, 100) : 0 },
    { skill: "Sessions", value: stats ? Math.min(stats.sessions_count * 12, 100) : 0 },
    { skill: "Messages", value: stats ? Math.min(stats.messages_count * 4, 100) : 0 },
    { skill: "Active", value: stats ? Math.min(stats.active_days_last_30 * 4, 100) : 0 },
    { skill: "Focus", value: stats ? Math.min((stats.notes_count + stats.sessions_count) * 10, 100) : 0 },
    { skill: "Streak", value: stats ? Math.min(stats.active_days_last_30 * 6, 100) : 0 },
  ];

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const recentActivities =
    (Array.isArray(stats?.recent_activity) ? stats.recent_activity : []).map((item, idx) => ({
      id: item.id || idx,
      type: item.type,
      title: item.title,
      date: formatDate(item.date),
      label:
        item.type === "note"
          ? "Document"
          : item.type === "interview"
          ? "Interview"
          : item.type === "quiz"
          ? "Quiz"
          : "Chat",
    })) || [];

  const kpis = [
    {
      label: "Notes Uploaded",
      value: stats?.notes_count ?? 0,
      icon: <FileText className="h-3.5 w-3.5" />,
    },
    {
      label: "Interviews",
      value: stats?.interviews_count ?? 0,
      icon: <Brain className="h-3.5 w-3.5" />,
    },
    {
      label: "Quizzes",
      value:
        stats?.avg_quiz_pct != null
          ? `${stats.quizzes_count ?? 0} (${stats.avg_quiz_pct}%)`
          : stats?.quizzes_count ?? 0,
      icon: <CheckSquare className="h-3.5 w-3.5" />,
    },
    {
      label: "Active Days (30d)",
      value: stats?.active_days_last_30 ?? 0,
      icon: <Calendar className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 sm:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-100">
              Dashboard
            </h1>
            {syncing && <Loader2 className="animate-spin w-3.5 h-3.5 text-zinc-500" />}
          </div>
          <p className="text-[13px] text-zinc-500 mt-0.5">
            Welcome back, {username || "Guest"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => navigate("/notes")}>
            Upload Notes
          </Button>
          <Button
            size="sm"
            onClick={() => navigate("/AIInterview")}
            rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
          >
            New Interview
          </Button>
        </div>
      </div>

      {/* KPI Strip — 4 clean hairline tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#060911]/65 backdrop-blur-xl rounded-xl border border-white/[0.08] px-4 py-3.5"
          >
            <div className="flex items-center justify-between text-zinc-500 mb-2">
              <span className="text-[12px] font-normal">{kpi.label}</span>
              {kpi.icon}
            </div>
            <p className="text-[24px] font-semibold tracking-[-0.03em] text-zinc-100 tabular-nums leading-none">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Main Row: Recent Activity + Skill Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#060911]/65 backdrop-blur-xl rounded-xl border border-white/[0.08] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-medium text-zinc-200">
              Recent Activity
            </h2>
            <button
              onClick={() => navigate("/notes")}
              className="text-[12px] text-zinc-500 hover:text-zinc-200 transition-premium cursor-pointer"
            >
              View notes
            </button>
          </div>

          {recentActivities.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-zinc-600">
              <FileText className="h-7 w-7 mb-2 opacity-40" />
              <p className="text-[13px]">No activity yet</p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {recentActivities.map((item) => (
                <button
                  key={item.id}
                  onClick={() => navigate("/notes")}
                  className="w-full flex items-center justify-between py-3 px-1.5 -mx-1.5 rounded-md hover:bg-white/[0.03] transition-premium text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-7 w-7 rounded-md bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-400 shrink-0">
                      {item.type === "note" ? (
                        <FileText className="h-3.5 w-3.5" />
                      ) : item.type === "interview" ? (
                        <Brain className="h-3.5 w-3.5" />
                      ) : item.type === "quiz" ? (
                        <CheckSquare className="h-3.5 w-3.5" />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-zinc-200 truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-zinc-500">{item.date}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-zinc-500 border border-white/[0.08] px-2 py-0.5 rounded-md shrink-0">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#060911]/65 backdrop-blur-xl rounded-xl border border-white/[0.08] p-5 flex flex-col">
          <h2 className="text-[13px] font-medium text-zinc-200 mb-2">
            Skill Breakdown
          </h2>
          <div className="h-52 w-full">
            <SkillRadarChart data={radarData} />
          </div>
        </div>
      </div>

      {/* Bottom Row: Readiness Bars + Streak */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#060911]/65 backdrop-blur-xl rounded-xl border border-white/[0.08] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[13px] font-medium text-zinc-200">
              Readiness
            </h2>
            <span className="text-[11px] text-zinc-500">
              {stats?.readiness?.is_real ? "Real data" : "Activity estimate"}
            </span>
          </div>
          <FeedbackScore
            confidence={stats?.readiness?.confidence ?? 0}
            clarity={stats?.readiness?.clarity ?? 0}
            accuracy={stats?.readiness?.accuracy ?? 0}
            speed={stats?.readiness?.speed ?? 0}
            improvements={
              stats?.notes_count === 0
                ? ["Upload your first PDF to begin", "Run a mock AI interview"]
                : ["Upload more study PDFs to improve coverage", "Practice with a resume-based quiz"]
            }
          />
        </div>

        <div className="lg:col-span-7 bg-[#060911]/65 backdrop-blur-xl rounded-xl border border-white/[0.08] p-5">
          <h2 className="text-[13px] font-medium text-zinc-200 mb-4">
            Activity
          </h2>
          <YearlyStreak data={streakData} />
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
