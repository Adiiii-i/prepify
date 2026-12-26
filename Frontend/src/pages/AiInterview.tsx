import { useEffect, useState } from "react";
import Vapi from "@vapi-ai/web";
import {
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Volume2,
  FileText,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "../components/context/AuthContext";
import API from "../api/api";
import { fetchNotes, type Note } from "../api/notesService";
import { getCached, setCached } from "../utils/cache";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Select from "../components/ui/Select";

const VAPI_PUBLIC_KEY = import.meta.env.VITE_VAPI_PUBLIC_KEY || "";
const BACKEND_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

const vapi = new Vapi(VAPI_PUBLIC_KEY);

interface InterviewHistoryItem {
  id: number;
  job_role: string;
  experience: string;
  level: string;
  summary: string | null;
  scores: {
    confidence?: number;
    clarity?: number;
    technical_depth?: number;
    communication?: number;
  } | null;
  feedback: {
    strengths?: string[];
    improvements?: string[];
  } | null;
  has_transcript: boolean;
  created_at: string | null;
}

function AIInterview() {
  const { username } = useAuth();
  const [viewState, setViewState] = useState<"config" | "interview" | "evaluation">("config");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [status, setStatus] = useState("Idle");
  const [activeInterviewId, setActiveInterviewId] = useState<number | null>(null);
  const [liveTranscript, setLiveTranscript] = useState<string[]>([]);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<{
    scores: Record<string, number>;
    summary: string;
    strengths: string[];
    improvements: string[];
  } | null>(null);

  // Form State
  const [name, setName] = useState(username || "Candidate");
  const [role, setRole] = useState("Senior Frontend Developer");
  const [exp, setExp] = useState("5");
  const [difficulty, setDifficulty] = useState("Medium (Intermediate)");
  const [selectedResumeId, setSelectedResumeId] = useState<string>("");
  const [notes, setNotes] = useState<Note[]>(() => getCached<Note[]>("notes_list", []));
  const [history, setHistory] = useState<InterviewHistoryItem[]>(() =>
    getCached<InterviewHistoryItem[]>("interview_history", [])
  );

  useEffect(() => {
    if (username) setName(username);
  }, [username]);

  const loadData = async () => {
    try {
      const [notesList, histRes] = await Promise.all([
        fetchNotes().catch(() => null),
        API.get("/interview/history").catch(() => null),
      ]);
      if (Array.isArray(notesList)) {
        setNotes(notesList);
        setCached("notes_list", notesList);
      }
      if (histRes && Array.isArray(histRes.data)) {
        setHistory(histRes.data);
        setCached("interview_history", histRes.data);
      }
    } catch {
      // Keep cached data on transient error
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    vapi.on("call-start", () => {
      setStatus("Connected");
      setLiveTranscript([]);
      setEvaluation(null);
      setViewState("interview");
      setIsMuted(false);
    });

    vapi.on("call-end", () => {
      setStatus("Call Ended");
      setIsSpeaking(false);
      setViewState("config");
      loadData();
    });

    vapi.on("speech-start", () => setIsSpeaking(true));
    vapi.on("speech-end", () => setIsSpeaking(false));

    vapi.on("message", (msg: any) => {
      if (msg?.type === "transcript" && msg?.transcriptType === "final" && msg?.transcript) {
        const speaker = (msg.role || "speaker").toUpperCase();
        setLiveTranscript((prev) => [...prev, `${speaker}: ${msg.transcript}`]);
      }
    });

    vapi.on("error", (e: any) => {
      console.error("Vapi Error:", e);
      const raw =
        e?.error?.message?.[0] ||
        e?.error?.message ||
        e?.error?.msg ||
        e?.errorMsg ||
        e?.error?.error ||
        e?.message ||
        (typeof e === "string" ? e : "");
      const msg =
        typeof raw === "string" && raw.trim()
          ? raw
          : e?.type
          ? `Voice connection error (${e.type})`
          : "Error connecting — check microphone permission and network";
      setStatus(msg);
      setViewState("config");
    });

    return () => {
      vapi.stop();
      vapi.removeAllListeners();
    };
  }, []);

  const startInterview = async () => {
    if (!VAPI_PUBLIC_KEY) {
      setStatus("Missing VITE_VAPI_PUBLIC_KEY in Vercel environment variables");
      return;
    }
    setStatus("Configuring...");
    setEvaluation(null);
    try {
      const response = await fetch(`${BACKEND_URL}/interview/api/get-vapi-config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          job_role: role,
          experience: exp,
          level: difficulty,
          resume_id: selectedResumeId ? parseInt(selectedResumeId, 10) : null,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || `Server error (${response.status})`);
      }
      if (!data.assistantId || !data.overrides) {
        throw new Error(data.detail || "Invalid Vapi config returned by backend");
      }

      setActiveInterviewId(data.interviewId || null);
      setStatus("Connecting...");
      await vapi.start(data.assistantId, data.overrides);
    } catch (err: any) {
      console.error("Error:", err);
      const msg =
        err?.message ||
        err?.errorMsg ||
        err?.error?.message?.[0] ||
        "Failed to start voice interview";
      setStatus(typeof msg === "string" ? msg : "Failed to start");
    }
  };

  const stopInterview = async () => {
    vapi.stop();
    if (activeInterviewId && liveTranscript.length > 0) {
      setEvaluating(true);
      setViewState("evaluation");
      try {
        const res = await API.post(`/interview/${activeInterviewId}/evaluate`, {
          transcript: liveTranscript.join("\n"),
        });
        setEvaluation(res.data);
        loadData();
      } catch (e) {
        console.error("Evaluation failed:", e);
        setViewState("config");
      } finally {
        setEvaluating(false);
      }
    }
  };

  const toggleMute = () => {
    const newMuteState = !isMuted;
    vapi.setMuted(newMuteState);
    setIsMuted(newMuteState);
  };

  return (
    <div className="min-h-screen w-full font-sans text-zinc-100 bg-transparent px-6 sm:px-8 py-8">
      <div className="max-w-5xl mx-auto">
        {viewState === "config" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Configure Form */}
            <div className="lg:col-span-7 bg-[#060911]/70 backdrop-blur-xl rounded-2xl border border-white/[0.08] p-7">
              <div className="mb-6">
                <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-zinc-100 mb-1">
                  Configure Interview
                </h1>
                <p className="text-[13px] text-zinc-500">
                  Optionally attach your uploaded resume so questions match your real projects
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Candidate Name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <Input
                    label="Years of Experience"
                    type="number"
                    min="0"
                    max="50"
                    value={exp}
                    onChange={(e) => setExp(e.target.value)}
                  />
                </div>

                <Input
                  label="Job Role / Position"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select
                    label="Difficulty Level"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    options={[
                      { value: "Easy (Beginner)", label: "Easy (Beginner)" },
                      { value: "Medium (Intermediate)", label: "Medium (Intermediate)" },
                      { value: "Hard (Advanced)", label: "Hard (Advanced)" },
                    ]}
                  />

                  <Select
                    label="Resume / Context PDF (Optional)"
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    options={[
                      { value: "", label: "General role-based" },
                      ...notes.map((n) => ({
                        value: String(n.id),
                        label: n.filename,
                      })),
                    ]}
                  />
                </div>

                <Button
                  onClick={startInterview}
                  isLoading={status === "Configuring..." || status === "Connecting..."}
                  fullWidth
                  size="lg"
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                  className="mt-2"
                >
                  Start Interview
                </Button>

                {status !== "Idle" &&
                  status !== "Configuring..." &&
                  status !== "Connecting..." && (
                    <p className="text-center text-[12px] text-zinc-400 mt-1">
                      {status}
                    </p>
                  )}
              </div>
            </div>

            {/* Right: Past Interviews History */}
            <div className="lg:col-span-5 bg-[#060911]/65 backdrop-blur-xl rounded-2xl border border-white/[0.08] p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[13px] font-medium text-zinc-200 flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-zinc-500" />
                  Recent Interviews
                </h2>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {history.length} total
                </span>
              </div>

              {history.length === 0 ? (
                <div className="py-10 text-center text-zinc-600">
                  <FileText className="h-6 w-6 mx-auto mb-2 opacity-40" />
                  <p className="text-[12.5px]">No interviews recorded yet</p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06] max-h-[360px] overflow-y-auto custom-scrollbar pr-1">
                  {history.slice(0, 8).map((item) => (
                    <div key={item.id} className="py-3 first:pt-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-medium text-zinc-200 truncate">
                          {item.job_role}
                        </p>
                        <span className="text-[10.5px] text-zinc-500 border border-white/[0.08] px-1.5 py-0.5 rounded shrink-0">
                          {item.level.split(" ")[0]}
                        </span>
                      </div>
                      {item.scores && (
                        <div className="flex gap-3 mt-1.5 text-[11px] text-zinc-400 tabular-nums">
                          <span>Conf {item.scores.confidence ?? 0}%</span>
                          <span>Clarity {item.scores.clarity ?? 0}%</span>
                          <span>Tech {item.scores.technical_depth ?? 0}%</span>
                        </div>
                      )}
                      {item.summary && (
                        <p className="text-[12px] text-zinc-500 mt-1 line-clamp-2">
                          {item.summary}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {viewState === "interview" && (
          <div className="max-w-lg mx-auto bg-[#060911]/75 backdrop-blur-xl rounded-2xl border border-white/[0.08] p-10 flex flex-col items-center justify-center min-h-[460px]">
            <div className="relative mb-10 mt-4">
              <div
                className={`w-40 h-40 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] shadow-[0_0_60px_rgba(96,165,250,0.3)] transition-all duration-300 flex items-center justify-center border border-white/20 ${
                  isSpeaking ? "scale-105 shadow-[0_0_80px_rgba(96,165,250,0.45)]" : ""
                }`}
              >
                {isSpeaking ? (
                  <Volume2 className="text-white w-12 h-12" />
                ) : (
                  <div className="w-2.5 h-2.5 bg-white rounded-full opacity-80" />
                )}
              </div>
            </div>

            <h2 className="text-[16px] font-medium text-zinc-100 mb-1">
              {isSpeaking ? "AI is speaking..." : "Listening..."}
            </h2>
            <p className="text-[12.5px] text-zinc-500 mb-8 text-center">
              {liveTranscript.length > 0
                ? `${liveTranscript.length} lines captured · AI evaluation runs on end`
                : "Speak clearly into your microphone"}
            </p>

            <div className="flex gap-3">
              <Button
                variant="secondary"
                onClick={toggleMute}
                leftIcon={isMuted ? <MicOff size={15} /> : <Mic size={15} />}
              >
                {isMuted ? "Unmute" : "Mute"}
              </Button>
              <Button
                variant="danger"
                onClick={stopInterview}
                leftIcon={<PhoneOff size={15} />}
              >
                End & Evaluate
              </Button>
            </div>
          </div>
        )}

        {viewState === "evaluation" && (
          <div className="max-w-2xl mx-auto bg-[#060911]/75 backdrop-blur-xl rounded-2xl border border-white/[0.08] p-7">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-[18px] font-semibold text-zinc-100 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#60A5FA]" />
                  Interview Evaluation
                </h2>
                <p className="text-[12.5px] text-zinc-500 mt-0.5">{role}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setViewState("config")}>
                New Interview
              </Button>
            </div>

            {evaluating ? (
              <div className="py-16 text-center text-zinc-400 text-[13px]">
                Analyzing transcript with Groq AI...
              </div>
            ) : evaluation ? (
              <div className="space-y-5">
                <p className="text-[13.5px] text-zinc-300 leading-relaxed">
                  {evaluation.summary}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {Object.entries(evaluation.scores || {}).map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-lg bg-white/[0.03] border border-white/[0.08] p-3 text-center"
                    >
                      <p className="text-[20px] font-semibold text-zinc-100 tabular-nums">
                        {v}%
                      </p>
                      <p className="text-[11px] text-zinc-500 capitalize mt-0.5">
                        {k.replace("_", " ")}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="rounded-lg bg-white/[0.02] border border-white/[0.07] p-4 space-y-2">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                      Strengths
                    </p>
                    {(Array.isArray(evaluation.strengths) ? evaluation.strengths : []).map((s, i) => (
                      <p key={i} className="text-[12.5px] text-zinc-300 flex gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        {s}
                      </p>
                    ))}
                  </div>
                  <div className="rounded-lg bg-white/[0.02] border border-white/[0.07] p-4 space-y-2">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                      To Improve
                    </p>
                    {(Array.isArray(evaluation.improvements) ? evaluation.improvements : []).map((s, i) => (
                      <p key={i} className="text-[12.5px] text-zinc-300 flex gap-2">
                        <AlertCircle className="h-3.5 w-3.5 text-[#60A5FA] shrink-0 mt-0.5" />
                        {s}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

export default AIInterview;
