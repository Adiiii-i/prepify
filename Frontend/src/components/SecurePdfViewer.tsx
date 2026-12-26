import React, { useEffect, useState, useRef } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { fetchNoteBlob } from "../api/notesService";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Loader2,
} from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

interface Props {
  noteId: number;
}

const SecurePdfViewer: React.FC<Props> = ({ noteId }) => {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let isMounted = true;
    const loadPdf = async () => {
      try {
        setLoading(true);
        setError(null);
        const blob = await fetchNoteBlob(noteId);
        const arrayBuffer = await blob.arrayBuffer();
        const loadedPdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        if (isMounted) {
          setPdfDoc(loadedPdf);
          setPageNum(1);
          setLoading(false);
        }
      } catch (err) {
        console.error("PDF Load Error:", err);
        if (isMounted) setError("Failed to load PDF. Please try again.");
        setLoading(false);
      }
    };
    if (noteId) loadPdf();
    return () => { isMounted = false; };
  }, [noteId]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current!;
        const context = canvas.getContext("2d")!;
        const outputScale = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = Math.floor(viewport.width) + "px";
        canvas.style.height = Math.floor(viewport.height) + "px";
        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;
        await page.render({
          canvasContext: context,
          canvas: canvas,
          viewport: viewport,
          transform: transform,
        }).promise;
      } catch (err) {
        console.error("Page Render Error:", err);
      }
    };
    renderPage();
  }, [pdfDoc, pageNum, scale]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-teal-400 mb-2" />
        <p className="text-body">Loading document...</p>
      </div>
    );
  }

  if (error) {
    return <div className="text-rose-400 p-4 text-center text-body">{error}</div>;
  }

  return (
    <div className="flex flex-col h-full bg-transparent rounded-lg overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#050811]/70 backdrop-blur-md border-b border-white/10 z-10">
        <div className="flex items-center gap-1">
          <button
            disabled={pageNum <= 1}
            onClick={() => setPageNum((p) => p - 1)}
            className="p-1.5 hover:bg-white/10 rounded-md disabled:opacity-30 transition-premium text-slate-300"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-body text-slate-300 font-medium w-20 text-center">
            {pageNum} / {pdfDoc?.numPages}
          </span>
          <button
            disabled={!pdfDoc || pageNum >= pdfDoc.numPages}
            onClick={() => setPageNum((p) => p + 1)}
            className="p-1.5 hover:bg-white/10 rounded-md disabled:opacity-30 transition-premium text-slate-300"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setScale((s) => Math.max(0.5, s - 0.2))}
            className="p-1.5 hover:bg-white/10 rounded-md transition-premium text-slate-300"
          >
            <ZoomOut size={16} />
          </button>
          <span className="text-caption text-slate-400 w-12 text-center">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={() => setScale((s) => Math.min(3.0, s + 0.2))}
            className="p-1.5 hover:bg-white/10 rounded-md transition-premium text-slate-300"
          >
            <ZoomIn size={16} />
          </button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="flex-1 overflow-auto flex justify-center p-4 bg-black/30 custom-scrollbar">
        <canvas ref={canvasRef} className="shadow-2xl rounded-sm" />
      </div>
    </div>
  );
};

export default SecurePdfViewer;
