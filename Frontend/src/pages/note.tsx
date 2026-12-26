import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import React, { useEffect, useState, useRef, useCallback } from "react";
import SecurePdfViewer from "../components/SecurePdfViewer";
import { getCached, setCached } from "../utils/cache";
import Button from "../components/ui/Button";
import {
  Upload,
  Menu,
  X,
  Send,
  Loader2,
  FileText,
  MessageSquare,
  GripVertical,
  Trash2,
  Edit2,
  Check,
  Brain,
} from "lucide-react";
import {
  fetchNotes,
  uploadNote,
  createChatSession,
  streamChatRequest,
  fetchChatHistory,
  fetchSessions,
  deleteNote,
  renameNote,
  type Note,
  type ChatMessage,
} from "../api/notesService";

const Notes: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [chatWidth, setChatWidth] = useState(420);
  const [isResizing, setIsResizing] = useState(false);

  const [notes, setNotes] = useState<Note[]>(() => getCached<Note[]>("notes_list", []));
  const [currentNote, setCurrentNote] = useState<Note | null>(null);

  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isChatLoading, setIsChatLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => { loadNotes(); }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "instant", block: "end" });
  };

  useEffect(() => { scrollToBottom(); }, [messages, isChatLoading]);

  const startResizing = useCallback(() => setIsResizing(true), []);
  const stopResizing = useCallback(() => setIsResizing(false), []);

  const resize = useCallback(
    (mouseMoveEvent: MouseEvent) => {
      if (isResizing) {
        const newWidth = document.body.clientWidth - mouseMoveEvent.clientX;
        if (newWidth > 300 && newWidth < 700) setChatWidth(newWidth);
      }
    },
    [isResizing]
  );

  useEffect(() => {
    window.addEventListener("mousemove", resize);
    window.addEventListener("mouseup", stopResizing);
    return () => {
      window.removeEventListener("mousemove", resize);
      window.removeEventListener("mouseup", stopResizing);
    };
  }, [resize, stopResizing]);

  const loadNotes = async () => {
    try {
      const data = await fetchNotes();
      const safe = Array.isArray(data) ? data : [];
      setNotes(safe);
      setCached("notes_list", safe);
    } catch (error) {
      console.error("Failed to load notes", error);
    }
  };

  const handleUploadClick = () => fileInputRef.current?.click();
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const newNote = await uploadNote(file);
      setNotes([newNote, ...notes]);
      handleNoteSelect(newNote);
    } catch (error) {
      console.error("Upload failed", error);
      alert("Failed to upload PDF");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteNote = async (e: React.MouseEvent, noteId: number) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this note and its chat history?")) return;
    try {
      await deleteNote(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      if (currentNote?.id === noteId) {
        setCurrentNote(null);
        setMessages([]);
        setSessionId(null);
      }
    } catch (error) {
      console.error("Failed to delete note", error);
      alert("Error deleting note");
    }
  };

  const startEditing = (e: React.MouseEvent, note: Note) => {
    e.stopPropagation();
    setEditingNoteId(note.id);
    setEditName(note.filename);
  };

  const saveRename = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!editingNoteId || !editName.trim()) return;
    try {
      await renameNote(editingNoteId, editName);
      setNotes((prev) => prev.map((n) => n.id === editingNoteId ? { ...n, filename: editName } : n));
      if (currentNote?.id === editingNoteId) {
        setCurrentNote((prev) => prev ? { ...prev, filename: editName } : null);
      }
      setEditingNoteId(null);
    } catch (error) {
      console.error("Failed to rename", error);
      alert("Error renaming note");
    }
  };

  const cancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingNoteId(null);
  };

  const handleNoteSelect = async (note: Note) => {
    if (editingNoteId === note.id) return;
    setCurrentNote(note);
    setMessages([]);
    setSessionId(null);
    setIsChatOpen(true);

    try {
      const existingSessions = await fetchSessions(note.id);
      if (existingSessions.length > 0) {
        const lastSession = existingSessions[0];
        setSessionId(lastSession.id);
        const history = await fetchChatHistory(lastSession.id);
        const formattedHistory: ChatMessage[] = history.map((msg: any) => ({
          role: msg.role,
          content: msg.content,
        }));
        setMessages(formattedHistory);
      } else {
        const session = await createChatSession(note.id, `Chat - ${note.filename}`);
        setSessionId(session.id);
        setMessages([{ role: "assistant", content: `Ready to chat about ${note.filename}!` }]);
      }
    } catch (error) {
      console.error("Failed to init chat", error);
    }
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || !sessionId) return;
    const userMsg = inputMessage;
    setInputMessage("");
    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    setIsChatLoading(true);
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
    try {
      await streamChatRequest(
        sessionId,
        userMsg,
        (chunk) => {
          setMessages((prev) => {
            const newArr = [...prev];
            const lastIndex = newArr.length - 1;
            newArr[lastIndex] = { ...newArr[lastIndex], content: newArr[lastIndex].content + chunk };
            return newArr;
          });
        },
        (err) => console.error("Stream error", err)
      );
    } catch (e) {
      console.error("Chat Request Error", e);
    } finally {
      setIsChatLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-transparent font-sans">
      {/* Left Sidebar */}
      <div
        className={`h-screen shrink-0 transition-all duration-300 bg-[#050811]/65 backdrop-blur-md border-r border-white/10 flex flex-col ${
          isSidebarOpen ? "w-[260px] p-4" : "w-0 p-0 overflow-hidden"
        }`}
      >
        {isSidebarOpen && (
          <>
              <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-white/[0.06]">
                <span className="text-[13px] font-medium text-zinc-200 flex items-center gap-2">
                  <FileText className="text-zinc-400 w-4 h-4" />
                  Notes
                </span>
              </div>

            <input type="file" ref={fileInputRef} className="hidden" accept="application/pdf" onChange={handleFileChange} />

            <Button
              onClick={handleUploadClick}
              isLoading={isUploading}
              fullWidth
              leftIcon={<Upload size={16} />}
              className="mb-4"
            >
              {isUploading ? "Uploading..." : "Upload PDF"}
            </Button>

            <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar">
              <p className="text-caption text-slate-500 uppercase tracking-widest mb-2">History</p>

              {notes.map((note) => (
                <div
                  key={note.id}
                  onClick={() => handleNoteSelect(note)}
                  className={`group relative px-2.5 py-2 rounded-lg cursor-pointer flex items-center justify-between transition-premium ${
                    currentNote?.id === note.id
                      ? "bg-white/[0.08] text-zinc-100"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                  }`}
                >
                  {editingNoteId === note.id ? (
                    <div className="flex items-center gap-1.5 w-full">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 bg-white/[0.08] text-slate-100 text-[13px] px-2 py-1 rounded-md border border-teal-400 outline-none"
                        autoFocus
                      />
                      <button onClick={saveRename} className="text-emerald-400 hover:text-emerald-300 p-0.5">
                        <Check size={14} />
                      </button>
                      <button onClick={cancelRename} className="text-rose-400 hover:text-rose-300 p-0.5">
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        <FileText size={14} className={currentNote?.id === note.id ? "text-[#60A5FA] shrink-0" : "text-zinc-500 shrink-0"} />
                        <span className={`truncate text-[13px] font-medium ${currentNote?.id === note.id ? "text-zinc-100" : "text-zinc-400"}`}>
                          {note.filename}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => startEditing(e, note)}
                          className="p-1 hover:bg-white/10 rounded-md text-slate-400 hover:text-teal-400"
                          title="Rename"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          onClick={(e) => handleDeleteNote(e, note.id)}
                          className="p-1 hover:bg-rose-500/15 rounded-md text-slate-400 hover:text-rose-400"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Center: PDF Viewer */}
      <div className="flex flex-1 overflow-hidden relative flex-col bg-transparent">
        <header className="flex justify-between items-center px-5 py-3 border-b border-white/10 shrink-0 z-10 bg-[#050811]/65 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-1.5 rounded-md hover:bg-white/10 text-slate-300 transition-premium"
            >
              <Menu size={18} />
            </button>
            <h2 className="text-[15px] font-semibold text-white truncate max-w-md">
              {currentNote ? currentNote.filename : "Select a Note"}
            </h2>
          </div>
          {!isChatOpen && currentNote && (
            <Button
              size="sm"
              onClick={() => setIsChatOpen(true)}
              leftIcon={<MessageSquare size={14} />}
            >
              Open Chat
            </Button>
          )}
        </header>

        <div className="flex-1 w-full h-full relative p-4">
          {currentNote ? (
            <div className="w-full h-full rounded-lg overflow-hidden border border-white/10 bg-[#070b14]/65 backdrop-blur-md shadow-xl">
              <SecurePdfViewer noteId={currentNote.id} />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-slate-400">
              <FileText size={64} className="mb-3 opacity-25" />
              <p className="text-body font-medium">Select a PDF from the sidebar to view</p>
            </div>
          )}
        </div>
      </div>

      {/* Resizer */}
      {isChatOpen && (
        <div
          className="w-1 hover:w-1.5 cursor-col-resize bg-transparent hover:bg-teal-400/30 transition-all z-20 flex items-center justify-center shrink-0"
          onMouseDown={startResizing}
        >
          <GripVertical size={14} className="text-slate-600" />
        </div>
      )}

      {/* Right: AI Chat Panel */}
      <div
        style={{ width: isChatOpen ? chatWidth : 0 }}
        className="flex flex-col bg-[#050811]/70 backdrop-blur-md border-l border-white/10 shrink-0 transition-all duration-100 ease-linear overflow-hidden"
      >
        {isChatOpen && (
          <>
            <header className="flex justify-between items-center px-4 py-3 border-b border-white/10 bg-transparent shrink-0">
              <div className="flex items-center gap-2">
                <Brain size={18} className="text-teal-400" />
                <h3 className="text-[15px] font-semibold text-white">AI Chat</h3>
              </div>
              <button
                onClick={() => setIsChatOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-white/10 hover:text-white transition-premium"
              >
                <X size={18} />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {messages.length === 0 && (
                <div className="text-center text-slate-500 mt-10">
                  <p className="text-body">Ask a question about this document...</p>
                </div>
              )}

              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[90%] px-4 py-3 rounded-xl text-[14px] leading-relaxed ${
                      msg.role === "user"
                        ? "bg-blue-500/20 text-slate-100 border border-blue-400/30 rounded-tr-sm"
                        : "bg-white/[0.05] text-slate-200 border border-white/10 rounded-tl-sm prose-premium"
                    }`}
                  >
                    {msg.role === "assistant" ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                    ) : (
                      msg.content
                    )}
                  </div>
                </div>
              ))}
              {isChatLoading && (
                <div className="flex justify-start">
                  <div className="bg-white/[0.05] p-3 rounded-lg border border-white/10">
                    <Loader2 className="animate-spin w-4 h-4 text-teal-400" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 border-t border-white/10 shrink-0 bg-transparent">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                  placeholder="Ask about this document..."
                  className="flex-1 bg-white/[0.05] text-slate-100 rounded-lg px-4 py-2.5 text-[14px] border border-white/15 focus:border-teal-400 focus:outline-none placeholder-slate-500 transition-premium"
                  disabled={!sessionId || isChatLoading}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!sessionId || isChatLoading}
                  className="bg-[#F4F4F5] p-2.5 rounded-lg text-[#09090B] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-premium cursor-pointer"
                >
                  <Send size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Notes;
