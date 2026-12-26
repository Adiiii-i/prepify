import React, { useState, useRef } from "react";
import {
  FileSpreadsheet,
  ListChecks,
  Upload,
  X,
  Clock,
  FileText,
  Brain,
  Send
} from "lucide-react";
import MCQQuizPage from "../components/quize/mcq";
import API from "../api/api";
import * as pdfjsLib from "pdfjs-dist";
import Button from "../components/ui/Button";
import { Textarea } from "../components/ui/Input";
import Card, { CardHeader } from "../components/ui/card";

// Initialize PDF worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

const ResumeGeneratedQuize: React.FC = () => {
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizType, setQuizType] = useState<"mcq" | null>("mcq");
  const [uploadType, setUploadType] = useState<"resume" | "notes" | null>(null);
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileObject, setFileObject] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Configuration State
  const [customPrompt, setCustomPrompt] = useState("");
  const [duration, setDuration] = useState(15);
  const [numQuestions, setNumQuestions] = useState(10);
  const [difficulty, setDifficulty] = useState("Medium");
  const [quizData, setQuizData] = useState(null);

  const resumeInputRef = useRef<HTMLInputElement>(null);
  const notesInputRef = useRef<HTMLInputElement>(null);
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

  const getProgress = () => {
    if (!uploadedFile) {
      return {
        step: "Step 1 of 3: Select Quiz Source",
        percent: "w-[33%]"
      };
    }
    if (!quizType) {
      return {
        step: "Step 2 of 3: Choose Output Type",
        percent: "w-[66%]"
      };
    }
    return {
      step: "Step 3 of 3: Customize & Generate",
      percent: "w-full"
    };
  };

  const progress = getProgress();

  const handleFileUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
    type: "resume" | "notes"
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      setFileError("Please upload a PDF file");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setFileError(
        `File size exceeds 10MB. Your file is ${(
          file.size /
          (1024 * 1024)
        ).toFixed(2)}MB`
      );
      return;
    }

    setFileError(null);
    setUploadType(type);
    setUploadedFile(file.name);
    setFileObject(file);
  };

  const handleResumeClick = () => resumeInputRef.current?.click();
  const handleNotesClick = () => notesInputRef.current?.click();

  const clearUpload = () => {
    setUploadedFile(null);
    setUploadType(null);
    setFileError(null);
    setFileObject(null);
  };

  const extractTextFromPDF = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(" ");
      fullText += pageText + "\n";
    }
    return fullText;
  };

  const generateQuiz = async () => {
    if (!fileObject || !quizType || !uploadType) return;

    setIsProcessing(true);
    setFileError(null);

    try {
      const extractedText = await extractTextFromPDF(fileObject);

      if (!extractedText.trim()) {
        throw new Error(
          "Could not extract text from the PDF. It might be an image-only PDF."
        );
      }

      const payload = {
        parsed_doc: extractedText.trim(),
        user_prompt:
          customPrompt.trim() || "Generate a quiz based on this content.",
        num_questions: numQuestions,
        difficulty,
      };

      const endpoint = uploadType === "notes" ? "/quiz/notes" : "/quiz/resume";
      const response = await API.post(endpoint, payload);
      
      setQuizData(response.data);
      setShowQuiz(true);
    } catch (error: any) {
      console.error("Quiz Generation Error:", error);
      let errorMessage = "Failed to generate quiz. Check login status.";
      if (error.response?.data?.detail) {
        if (typeof error.response.data.detail === "string") {
          errorMessage = error.response.data.detail;
        } else if (
          Array.isArray(error.response.data.detail) &&
          error.response.data.detail.length > 0
        ) {
          const firstError = error.response.data.detail[0];
          errorMessage = `Validation Error: Field '${firstError.loc.join(
            " -> "
          )}' ${firstError.msg}`;
        }
      } else if (error.code === "ERR_BAD_REQUEST") {
        errorMessage = "Server rejected the data. Are you logged in?";
      }
      setFileError(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  if (showQuiz) {
    return (
      <MCQQuizPage
        data={quizData}
        onBack={() => setShowQuiz(false)}
        totalTimeSeconds={duration * 60}
      />
    );
  }

  // ---- UI COMPONENTS ----

  const OutputTypeOption = ({ icon, title, desc, value }: any) => {
    const isSelected = quizType === value;
    return (
      <div
        onClick={() => setQuizType(value)}
        className={`p-4 rounded-xl border transition-premium cursor-pointer flex flex-col gap-2.5 group h-full
          ${
            isSelected
              ? "bg-white/[0.06] border-[#60A5FA]/50"
              : "bg-white/[0.02] border-white/[0.08] hover:border-white/[0.16]"
          }
        `}
      >
        <div className="flex items-center gap-3">
          <div
            className={`p-1.5 rounded-lg border ${
              isSelected
                ? "bg-[#60A5FA]/15 border-[#60A5FA]/30 text-[#60A5FA]"
                : "bg-white/[0.04] border-white/[0.08] text-zinc-400"
            }`}
          >
            {icon}
          </div>
          <h4 className="text-[13px] font-medium text-zinc-100">
            {title}
          </h4>
        </div>
        <p className="text-[12.5px] leading-relaxed text-zinc-400">{desc}</p>
      </div>
    );
  };

  return (
    <div className="w-full min-h-screen bg-transparent text-slate-100 font-sans flex flex-col items-center p-6 lg:p-8">
      <div className="max-w-5xl w-full flex flex-col gap-6">
        
        {/* Header */}
        <div className="mb-1 shrink-0">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-100">
            Quiz Generator
          </h1>
          <p className="text-[13px] text-zinc-500 mt-0.5">
            Generate multiple-choice assessments from your resume or notes
          </p>
        </div>

        {/* Progress Indicator */}
        <div className="w-full shrink-0 bg-[#060911]/65 backdrop-blur-xl border border-white/[0.08] rounded-xl px-4 py-3">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[12px] font-medium text-zinc-400">
              {progress.step}
            </span>
          </div>
          <div className="w-full h-1 bg-white/[0.06] rounded-full overflow-hidden">
            <div className={`h-full bg-[#60A5FA] transition-all duration-300 ${progress.percent}`}></div>
          </div>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT COLUMN */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            {/* 1. Source Card */}
            <Card elevation={1}>
              <CardHeader 
                title="1. Select Quiz Source" 
                icon={<FileSpreadsheet size={18} />} 
              />

              <div className="space-y-4">
                <p className="text-body text-slate-400">
                  Upload your material (Max 10MB PDF).
                </p>

                <div className="flex gap-4">
                  <Button
                    variant={uploadType === "resume" ? "primary" : "secondary"}
                    onClick={handleResumeClick}
                    fullWidth
                    leftIcon={<Upload className="w-4 h-4" />}
                  >
                    Resume
                  </Button>
                  <Button
                    variant={uploadType === "notes" ? "primary" : "secondary"}
                    onClick={handleNotesClick}
                    fullWidth
                    leftIcon={<Upload className="w-4 h-4" />}
                  >
                    Notes
                  </Button>
                </div>

                <input
                  ref={resumeInputRef}
                  type="file"
                  accept=".pdf"
                  onChange={(e) => handleFileUpload(e, "resume")}
                  className="hidden"
                />
                <input
                  ref={notesInputRef}
                  type="file"
                  accept=".pdf"
                  onChange={(e) => handleFileUpload(e, "notes")}
                  className="hidden"
                />

                {fileError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-md text-rose-300 text-[13px]">
                    {fileError}
                  </div>
                )}

                {uploadedFile && (
                  <div className="p-3 bg-teal-500/10 border border-teal-500/30 rounded-md flex items-center justify-between">
                    <div className="overflow-hidden">
                      <p className="text-teal-300 font-semibold text-[12px] mb-0.5">
                        File Uploaded
                      </p>
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-teal-400 shrink-0" />
                        <span className="text-teal-100 text-[14px] font-medium truncate">
                          {uploadedFile}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={clearUpload}
                      className="text-teal-400 hover:text-white hover:bg-teal-500/20 p-1.5 rounded-md transition-premium shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </Card>

            {/* 2. Output Type Selection */}
            <Card elevation={1}>
              <CardHeader 
                title="2. Choose Output Type" 
                icon={<ListChecks size={18} />} 
              />
              <div className="grid grid-cols-1">
                <OutputTypeOption
                  value="mcq"
                  icon={<ListChecks className="w-5 h-5" />}
                  title="Multiple Choice Quiz (MCQ)"
                  desc="Generate a standardized multiple-choice assessment based on the document's contents."
                />
              </div>
            </Card>
          </div>

          {/* RIGHT COLUMN: Configuration */}
          <div className="lg:col-span-5 flex flex-col h-full">
            <Card elevation={1} className="h-full flex flex-col">
              <CardHeader 
                title="3. Configure" 
                icon={<Clock size={18} />} 
              />

              <div className="flex-1 flex flex-col gap-6">
                
                {/* Custom Prompt */}
                <div className="flex-1 flex flex-col min-h-0">
                  <Textarea
                    label="Custom Instructions (Optional)"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="e.g., 'Focus heavily on React hooks and state management...'"
                    className="min-h-[140px] flex-1"
                  />
                </div>

                {/* Difficulty & Question Count */}
                <div className="grid grid-cols-2 gap-3 shrink-0">
                  <div>
                    <label className="block text-[12px] font-medium text-zinc-400 mb-1.5">
                      Difficulty
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {["Easy", "Medium", "Hard"].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setDifficulty(lvl)}
                          className={`h-8 rounded-md text-[11.5px] font-medium border transition-premium cursor-pointer ${
                            difficulty === lvl
                              ? "bg-[#F4F4F5] text-[#09090B] border-white"
                              : "bg-white/[0.03] text-zinc-400 border-white/[0.08] hover:text-zinc-200"
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-zinc-400 mb-1.5">
                      Questions
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {[5, 10, 15].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setNumQuestions(cnt)}
                          className={`h-8 rounded-md text-[11.5px] font-medium border transition-premium cursor-pointer tabular-nums ${
                            numQuestions === cnt
                              ? "bg-[#F4F4F5] text-[#09090B] border-white"
                              : "bg-white/[0.03] text-zinc-400 border-white/[0.08] hover:text-zinc-200"
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Duration Slider */}
                <div className="shrink-0">
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-[14px] font-medium text-slate-300">
                      Quiz Duration
                    </label>
                    <span className="bg-white/[0.06] text-slate-200 px-2.5 py-1 rounded-md text-[13px] font-semibold border border-white/10">
                      {duration} min
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="60"
                    step="1"
                    value={duration}
                    onChange={(e) => setDuration(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-white/[0.1] rounded-lg appearance-none cursor-pointer accent-[#60A5FA]"
                  />
                  <div className="flex justify-between text-[12px] text-slate-500 mt-2 font-medium">
                    <span>5m</span>
                    <span>30m</span>
                    <span>60m</span>
                  </div>
                </div>

                {/* Action Button */}
                <Button
                  size="lg"
                  fullWidth
                  onClick={generateQuiz}
                  disabled={!quizType || !fileObject || isProcessing}
                  isLoading={isProcessing}
                  leftIcon={!isProcessing && <Send className="w-5 h-5" />}
                  className="mt-2"
                >
                  {isProcessing ? "Generating Quiz..." : "Generate Quiz"}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResumeGeneratedQuize;
