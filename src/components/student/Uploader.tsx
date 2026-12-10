"use client";

import { useRef, useState } from "react";
import { FileUp, UploadCloud } from "lucide-react";
import { HiveLoader } from "@/components/HiveLoader";
import { Notice } from "@/components/PageHeading";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import type { ResumeView } from "@/lib/shared/types";

const MAX = 4 * 1024 * 1024;

/** Drop zone + file picker. Uploads, waits for the analysis, hands it back. */
export function Uploader({ onDone, compact }: { onDone: (r: ResumeView) => void; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function send(file: File | undefined) {
    if (!file) return;
    setError("");
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "pdf" && ext !== "docx") return setError("Upload your resume as a PDF or a Word (.docx) file.");
    if (file.size > MAX) return setError("Resume files must be 4 MB or smaller.");
    setBusy(file.name);
    try {
      const form = new FormData();
      form.append("file", file);
      const { resume } = await api<{ resume: ResumeView }>("/api/resume", { method: "POST", body: form });
      onDone(resume);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }

  if (busy) {
    return (
      <div className={cn("rounded-xl border border-primary/25 bg-card flex flex-col items-center justify-center text-center px-6", compact ? "py-8" : "py-14")}>
        <HiveLoader size={compact ? 64 : 88} />
        <p className="text-heading-sm mt-4">Reading your resume…</p>
        <p className="text-body-sm text-muted-foreground mt-1 truncate max-w-full">{busy}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void send(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "rounded-xl border border-dashed flex flex-col items-center justify-center text-center px-6 transition-shape",
          compact ? "py-7" : "py-14",
          drag ? "border-primary bg-primary/5" : "border-carbon-border-hi bg-card/60 hover:border-primary/50",
        )}
      >
        <span className={cn("rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary", compact ? "size-10" : "size-14")}>
          <UploadCloud size={compact ? 20 : 26} strokeWidth={1.5} />
        </span>
        <p className={cn("mt-4", compact ? "text-heading-sm" : "text-heading-md")}>{compact ? "Upload a new version" : "Upload your resume"}</p>
        <p className="text-body-sm text-muted-foreground mt-1.5">Drag a PDF or .docx here, up to 4 MB. Analysed in seconds.</p>
        <Button className="mt-5" size={compact ? "sm" : "default"} onClick={() => input.current?.click()}>
          <FileUp strokeWidth={1.75} /> Choose file
        </Button>
        <input
          ref={input}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          onChange={(e) => void send(e.target.files?.[0])}
        />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
