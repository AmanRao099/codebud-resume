"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";

/*
 * Renders a PDF in the page with pdf.js (the unpdf build the analyser already
 * uses), one canvas per page. The browser's own PDF viewer is not used: it
 * does not run inside an iframe on phones, is off when the browser is set to
 * download PDFs, and shows only a broken-file icon in those cases.
 */

type Proxy = Awaited<ReturnType<typeof import("unpdf").getDocumentProxy>>;

const ZOOMS = [0.75, 1, 1.25, 1.5, 2];

export function PdfViewer({ src, title, className }: { src: string; title: string; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<Proxy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);

  // Load the document.
  useEffect(() => {
    let live = true;
    let doc: Proxy | null = null;
    setPdf(null);
    setError(null);
    (async () => {
      const res = await fetch(src, { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) throw new Error(res.status === 404 ? "The file was not found." : `The file could not be loaded (${res.status}).`);
      const data = new Uint8Array(await res.arrayBuffer());
      const { getDocumentProxy } = await import("unpdf");
      doc = await getDocumentProxy(data);
      if (live) setPdf(doc);
      else void doc.loadingTask.destroy();
    })().catch((e: unknown) => {
      if (live) setError(e instanceof Error && e.message ? e.message : "The PDF could not be shown.");
    });
    return () => {
      live = false;
      if (doc) void doc.loadingTask.destroy();
    };
  }, [src]);

  // Track the available width so pages fit it.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw every page whenever the document, width or zoom changes.
  useEffect(() => {
    const host = pagesRef.current;
    if (!pdf || !host || width < 50) return;
    let cancelled = false;
    const tasks: { cancel: () => void }[] = [];
    (async () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const target = Math.max(200, (width - 32) * zoom);
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: (target / base.width) * dpr });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
        canvas.className = "block mx-auto bg-white shadow-elev-2 rounded-sm";
        canvas.setAttribute("aria-label", `${title}, page ${n} of ${pdf.numPages}`);
        canvas.setAttribute("role", "img");
        const task = page.render({ canvas, viewport });
        tasks.push(task);
        await task.promise;
        if (cancelled) return;
        // Show pages as they finish, replacing the previous drawing at once.
        if (n === 1) host.replaceChildren(canvas);
        else host.appendChild(canvas);
      }
    })().catch((e: unknown) => {
      if (!cancelled && !(e instanceof Error && e.name === "RenderingCancelledException")) {
        setError("The PDF could not be drawn.");
      }
    });
    return () => {
      cancelled = true;
      tasks.forEach((t) => t.cancel());
    };
  }, [pdf, width, zoom, title]);

  const zi = ZOOMS.indexOf(zoom);

  return (
    <div ref={wrap} className={`relative overflow-auto mh-scroll bg-muted/40 ${className || ""}`}>
      {error ? (
        <div className="h-full flex items-center justify-center p-6 text-sm text-muted-foreground text-center">
          {error} Use the download button to open the file.
        </div>
      ) : !pdf ? (
        <div className="h-full flex items-center justify-center p-6 text-sm text-muted-foreground">Loading the PDF…</div>
      ) : (
        <>
          <div className="sticky top-2 z-10 flex justify-end px-3 pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-1 rounded-md border bg-card/90 backdrop-blur px-1 py-0.5 shadow-elev-2 text-xs">
              <button type="button" onClick={() => setZoom(ZOOMS[Math.max(0, zi - 1)])} disabled={zi <= 0} className="p-1.5 rounded hover:bg-accent/50 disabled:opacity-40" title="Zoom out" aria-label="Zoom out">
                <Minus size={13} strokeWidth={1.75} />
              </button>
              <span className="w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, zi + 1)])} disabled={zi >= ZOOMS.length - 1} className="p-1.5 rounded hover:bg-accent/50 disabled:opacity-40" title="Zoom in" aria-label="Zoom in">
                <Plus size={13} strokeWidth={1.75} />
              </button>
              <span className="pl-1 pr-1.5 text-muted-foreground">{pdf.numPages} {pdf.numPages === 1 ? "page" : "pages"}</span>
            </div>
          </div>
          <div ref={pagesRef} className="flex flex-col gap-4 px-4 pt-2 pb-4" />
        </>
      )}
    </div>
  );
}
