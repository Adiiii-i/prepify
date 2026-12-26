import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  CheckCircle,
  XCircle,
  ArrowLeft,
  Clock,
  AlertCircle,
} from "lucide-react";
import API from "../../api/api";
import Button from "../ui/Button";

interface BackendQuestion {
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  User_response: string;
}

interface MCQQuizPageProps {
  onBack: () => void;
  totalTimeSeconds?: number;
  data?: {
    quiz_id?: number | null;
    quiz: BackendQuestion[];
  } | null;
}

type QStatus = "notVisited" | "visited" | "answered" | "markedForReview";

interface QuestionItem {
  id: number;
  question: string;
  options: string[];
  answer: string;
  explanation?: string;
  selected?: string | null;
  status?: QStatus;
}

const mapBackendAnswerToText = (key: string, options: string[]) => {
  const map: Record<string, number> = { a: 0, b: 1, c: 2, d: 3 };
  const idx = map[key.toLowerCase()] ?? -1;
  return idx >= 0 && idx < options.length ? options[idx] : "";
};

const formatTime = (seconds: number) => {
  const mm = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const ss = (seconds % 60).toString().padStart(2, "0");
  return `${mm}:${ss}`;
};

const MCQQuizPage: React.FC<MCQQuizPageProps> = ({
  onBack,
  totalTimeSeconds = 15 * 60,
  data,
}) => {
  const [questions, setQuestions] = useState<QuestionItem[]>(() => {
    if (data && data.quiz && data.quiz.length > 0) {
      return data.quiz.map((q, idx) => ({
        id: idx + 1,
        question: q.question,
        options: q.options,
        answer: mapBackendAnswerToText(q.answer, q.options),
        explanation: q.explanation,
        selected: null,
        status: idx === 0 ? "visited" : "notVisited",
      }));
    }
    return [];
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [showScore, setShowScore] = useState(false);
  const [timeLeft, setTimeLeft] = useState(totalTimeSeconds);

  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex] || {
    id: 0,
    question: "Loading...",
    options: [],
    answer: "",
    status: "notVisited",
  };

  useEffect(() => {
    if (showScore) return;
    if (timeLeft <= 0) {
      handleAutoSubmit();
      return;
    }
    const t = setInterval(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [timeLeft, showScore]);

  const handleAnswerClick = useCallback(
    (option: string) => {
      setQuestions((prev) =>
        prev.map((q, idx) =>
          idx === currentIndex
            ? { ...q, selected: option, status: "answered" }
            : q
        )
      );
    },
    [currentIndex]
  );

  const goToQuestion = useCallback(
    (index: number) => {
      setQuestions((prev) =>
        prev.map((q, idx) => {
          if (idx === currentIndex) {
            if (q.status === "answered" || q.status === "markedForReview")
              return q;
            return { ...q, status: "visited" };
          }
          return q;
        })
      );
      setCurrentIndex(index);
    },
    [currentIndex]
  );

  const handleSaveAndNext = useCallback(() => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx === currentIndex) {
          return {
            ...q,
            status:
              q.status === "markedForReview"
                ? "markedForReview"
                : q.selected
                ? "answered"
                : "visited",
          };
        }
        return q;
      })
    );

    const next = currentIndex + 1;
    if (next < totalQuestions) {
      goToQuestion(next);
    } else {
      handleSubmit();
    }
  }, [currentIndex, goToQuestion, totalQuestions]);

  const handleMarkForReview = useCallback(() => {
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === currentIndex ? { ...q, status: "markedForReview" } : q
      )
    );
    const next = currentIndex + 1;
    if (next < totalQuestions) goToQuestion(next);
  }, [currentIndex, goToQuestion, totalQuestions]);

  const handleClearResponse = useCallback(() => {
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === currentIndex ? { ...q, selected: null, status: "visited" } : q
      )
    );
  }, [currentIndex]);

  const computeScore = useCallback(() => {
    let s = 0;
    questions.forEach((q) => {
      if (q.selected === q.answer) s += 1;
    });
    return s;
  }, [questions]);

  const handleSubmit = useCallback(() => {
    const finalScore = computeScore();
    if (data?.quiz_id && questions.length > 0) {
      API.post(`/quiz/${data.quiz_id}/submit`, {
        score: finalScore,
        total: questions.length,
      }).catch(() => {});
    }
    setShowScore(true);
  }, [computeScore, data?.quiz_id, questions.length]);

  const handleAutoSubmit = useCallback(() => {
    handleSubmit();
  }, [handleSubmit]);

  const statusClassForPalette = (q: QuestionItem, idx: number) => {
    const isActive = idx === currentIndex;
    const baseClass =
      "w-[36px] h-[36px] rounded-md flex items-center justify-center font-semibold text-[13px] transition-premium border-2";

    const borderClass = isActive
      ? "border-teal-400 shadow-sm"
      : "border-transparent";

    let bgClass = "";
    let textClass = "text-slate-200";

    switch (q.status) {
      case "answered":
        bgClass = "bg-blue-500/25";
        textClass = "text-blue-200";
        break;
      case "markedForReview":
        bgClass = "bg-rose-500/30";
        textClass = "text-rose-200";
        break;
      case "visited":
        bgClass = "bg-amber-500/25";
        textClass = "text-amber-200";
        break;
      default:
        bgClass = "bg-white/[0.08]";
        textClass = "text-slate-400";
    }

    return `${baseClass} ${bgClass} ${textClass} ${borderClass}`;
  };

  const score = useMemo(() => computeScore(), [questions, computeScore]);

  // --- RENDER SCORE + ANSWER REVIEW ---
  if (showScore) {
    const pct = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    return (
      <div className="min-h-screen bg-transparent py-10 px-5 w-full">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="p-8 bg-[#060911]/75 backdrop-blur-xl rounded-2xl text-center border border-white/[0.08]">
            <CheckCircle className="w-10 h-10 text-[#60A5FA] mx-auto mb-3" />
            <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-zinc-100 mb-1">
              Quiz Complete
            </h2>
            <p className="text-[13px] text-zinc-500 mb-6">
              Score saved to your dashboard readiness metrics
            </p>

            <div className="inline-flex items-baseline gap-2 mb-6">
              <span className="text-[48px] font-semibold tracking-[-0.04em] text-zinc-100 tabular-nums leading-none">
                {score}
              </span>
              <span className="text-[18px] text-zinc-500 tabular-nums">
                / {totalQuestions} ({pct}%)
              </span>
            </div>

            <div className="flex justify-center">
              <Button
                size="md"
                onClick={onBack}
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              >
                Back to Generator
              </Button>
            </div>
          </div>

          <div className="bg-[#060911]/70 backdrop-blur-xl rounded-2xl border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-[13px] font-medium text-zinc-200">
              Answer Review
            </h3>
            <div className="divide-y divide-white/[0.06]">
              {questions.map((q, i) => {
                const isCorrect = q.selected === q.answer;
                return (
                  <div key={q.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-start gap-2.5">
                      {isCorrect ? (
                        <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <p className="text-[13.5px] font-medium text-zinc-100">
                        {i + 1}. {q.question}
                      </p>
                    </div>
                    <div className="pl-6 space-y-1 text-[12.5px]">
                      <p className="text-zinc-400">
                        Your answer:{" "}
                        <span className={isCorrect ? "text-emerald-300" : "text-rose-300"}>
                          {q.selected || "Not answered"}
                        </span>
                      </p>
                      {!isCorrect && (
                        <p className="text-zinc-400">
                          Correct answer:{" "}
                          <span className="text-emerald-300">{q.answer}</span>
                        </p>
                      )}
                      {q.explanation && (
                        <p className="text-zinc-500 leading-relaxed pt-0.5">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent text-slate-400">
        No questions available. Please try generating again.
        <button
          onClick={onBack}
          className="ml-4 text-teal-400 underline hover:text-teal-300 font-medium"
        >
          Go Back
        </button>
      </div>
    );
  }

  // --- MAIN QUIZ UI ---
  return (
    <div className="min-h-screen bg-transparent text-slate-100 p-4 lg:p-8 font-sans w-full">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
        
        {/* Left: Main Question area */}
        <div className="col-span-12 lg:col-span-8 flex flex-col h-[calc(100vh-100px)]">
          <div className="mb-4 flex items-center justify-between shrink-0">
            <button
              onClick={onBack}
              className="flex items-center text-slate-400 hover:text-white font-medium text-[14px] transition-premium"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Exit Quiz
            </button>
            <div className="hidden md:block text-slate-300 font-semibold text-[13px] bg-[#070b14]/65 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/10 shadow-sm">
              Question {currentIndex + 1} of {totalQuestions}
            </div>
          </div>

          <div className="bg-[#070b14]/70 backdrop-blur-md rounded-xl shadow-xl border border-white/10 p-8 flex-1 flex flex-col min-h-0 overflow-y-auto custom-scrollbar">
            <div className="mb-8">
              <h2 className="text-heading-2 text-white leading-relaxed">
                {currentQuestion.question}
              </h2>
            </div>

            <div className="grid gap-3 flex-1 content-start">
              {currentQuestion.options.map((opt, i) => {
                const isSelected = currentQuestion.selected === opt;

                let optionClass =
                  "bg-white/[0.03] border-2 border-white/10 text-slate-200 hover:bg-white/[0.07]";

                if (isSelected) {
                  optionClass =
                    "bg-teal-500/15 border-teal-400 text-teal-100 font-semibold shadow-sm";
                }

                return (
                  <button
                    key={i}
                    onClick={() => handleAnswerClick(opt)}
                    className={`p-4 rounded-lg text-left transition-premium flex justify-between items-center group ${optionClass}`}
                  >
                    <span className="text-[15px] pr-4">{opt}</span>
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0
                        ${
                          isSelected
                            ? "border-teal-400"
                            : "border-slate-500 group-hover:border-teal-400"
                        }
                    `}
                    >
                      {isSelected && (
                        <div className="w-2.5 h-2.5 rounded-full bg-teal-400"></div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom actions */}
            <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row gap-3 items-center justify-between shrink-0">
              <div className="flex gap-3 w-full sm:w-auto">
                <Button
                  variant="secondary"
                  onClick={handleMarkForReview}
                  className="flex-1 sm:flex-none"
                >
                  Mark for Review
                </Button>
                <Button
                  variant="ghost"
                  onClick={handleClearResponse}
                  disabled={!currentQuestion.selected}
                  className="flex-1 sm:flex-none"
                >
                  Clear
                </Button>
              </div>

              <Button
                onClick={handleSaveAndNext}
                className="w-full sm:w-auto"
                rightIcon={<ChevronRight className="w-4 h-4" />}
              >
                {currentIndex === totalQuestions - 1
                  ? "Submit Quiz"
                  : "Save & Next"}
              </Button>
            </div>
          </div>
        </div>

        {/* Right: Sidebar */}
        <aside className="col-span-12 lg:col-span-4 h-full flex flex-col gap-6">
          
          {/* Timer Card */}
          <div className="bg-[#070b14]/70 backdrop-blur-md rounded-xl p-6 shadow-xl border border-white/10 text-center">
            <div className="flex items-center justify-center gap-2 text-slate-400 mb-2">
              <Clock className="w-4 h-4" /> 
              <span className="text-[13px] font-semibold uppercase tracking-wide">Time Remaining</span>
            </div>
            <div className={`text-[40px] font-mono font-bold tracking-tight ${timeLeft < 180 ? 'text-rose-400' : 'text-white'}`}>
              {formatTime(Math.max(0, timeLeft))}
            </div>
          </div>

          {/* Palette Card */}
          <div className="bg-[#070b14]/70 backdrop-blur-md rounded-xl p-6 shadow-xl border border-white/10 flex-1 flex flex-col min-h-0">
            <h3 className="text-[16px] font-semibold text-white mb-4 border-b border-white/10 pb-3 shrink-0">
              Question Palette
            </h3>

            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 pb-2">
              <div className="flex flex-wrap gap-2.5">
                {questions.map((q, idx) => (
                  <button
                    key={q.id}
                    onClick={() => goToQuestion(idx)}
                    className={statusClassForPalette(q, idx)}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div className="mt-6 pt-4 border-t border-white/10 grid grid-cols-2 gap-y-3 gap-x-2 text-[12px] font-medium text-slate-400 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 bg-blue-500/25 border border-blue-400/40 rounded-sm"></div>{" "}
                Answered
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 bg-amber-500/25 border border-amber-400/40 rounded-sm"></div>{" "}
                Not Answered
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 bg-rose-500/30 border border-rose-400/40 rounded-sm"></div>{" "}
                Marked
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 bg-white/[0.08] border border-white/15 rounded-sm"></div>{" "}
                Not Visited
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <Button
            variant="danger"
            size="lg"
            onClick={() => {
              if (window.confirm("Are you sure you want to submit the test?"))
                handleSubmit();
            }}
            fullWidth
            leftIcon={<AlertCircle className="w-4 h-4" />}
            className="shrink-0"
          >
            Submit Test
          </Button>
        </aside>
      </div>
    </div>
  );
};

export default MCQQuizPage;
