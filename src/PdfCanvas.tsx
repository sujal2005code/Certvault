import { useEffect, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

type Props = {
  url: string;
  page: number;
  scale: number;
  onPages?: (count: number) => void;
  thumbnail?: boolean;
};

export default function PdfCanvas({ url, page, scale, onPages, thumbnail = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let task: ReturnType<typeof pdfjs.getDocument> | undefined;

    async function render() {
      if (!canvasRef.current || !url) return;
      setError("");
      try {
        task = pdfjs.getDocument(url);
        const pdf = await task.promise;
        if (cancelled) return;
        onPages?.(pdf.numPages);
        const safePage = Math.min(Math.max(page, 1), pdf.numPages);
        const pdfPage = await pdf.getPage(safePage);
        const base = pdfPage.getViewport({ scale: 1 });
        const maxWidth = thumbnail ? 420 : Math.min(window.innerWidth - 64, 1100);
        const fitScale = thumbnail ? maxWidth / base.width : Math.min(maxWidth / base.width, (window.innerHeight - 190) / base.height);
        const viewport = pdfPage.getViewport({ scale: (thumbnail ? fitScale : fitScale) * (thumbnail ? 1 : scale) });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const context = canvas.getContext("2d");
        if (!context) return;
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        await pdfPage.render({ canvasContext: context, viewport }).promise;
      } catch (e) {
        if (!cancelled) setError("This PDF preview couldn't be loaded. Please try again later.");
      }
    }
    render();
    return () => {
      cancelled = true;
      try { task?.destroy(); } catch { /* ignore cleanup errors */ }
    };
  }, [url, page, scale, thumbnail, onPages]);

  return (
    <div className={`pdf-canvas-wrap ${thumbnail ? "pdf-thumb" : ""}`}>
      {error ? <div className="pdf-error">{error}</div> : <canvas ref={canvasRef} aria-label="Certificate PDF page" />}
    </div>
  );
}
