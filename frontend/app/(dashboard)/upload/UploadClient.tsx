"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HiCloudUpload, HiCheckCircle } from "react-icons/hi";

const ACCEPTED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

const MAX_BYTES = 10 * 1024 * 1024; // 10MB (match your API)

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

async function refreshAccessTokenIfNeeded() {
  // Your refresh route should set a new access cookie if refresh cookie is valid
  const res = await fetch("/api/auth/refresh", { method: "POST" });
  return res.ok;
}

type UploadResponse =
  | {
      ok: true;
      resume: {
        id: string;
        originalName: string;
        mimeType: string;
        size: number;
        secureUrl: string;
        publicId: string;
        createdAt: string;
      };
    }
  | { error: string };

export default function UploadClient() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // We keep your existing "analysis" UX but now it reflects upload status.
  const [progress, setProgress] = useState<number>(0);
  const [analyzing, setAnalyzing] = useState(false);

  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);

  const onFilesSelected = useCallback((files: FileList | null) => {
    setError(null);
    setUploadedUrl(null);

    if (!files || files.length === 0) return;
    const f = files[0];

    if (!ACCEPTED_TYPES.includes(f.type)) {
      setError("Unsupported file type. Please upload PDF, DOC, DOCX or TXT.");
      return;
    }

    if (f.size > MAX_BYTES) {
      setError(`File too large. Max ${(MAX_BYTES / (1024 * 1024)).toFixed(0)}MB.`);
      return;
    }

    setFile(f);
    setProgress(0);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOver(false);
      onFilesSelected(e.dataTransfer.files);
    },
    [onFilesSelected]
  );

  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const startAnalyze = useCallback(async () => {
    if (!file) return;

    setAnalyzing(true);
    setError(null);
    setUploadedUrl(null);
    setProgress(0);

    // NOTE: fetch() doesn't provide real upload progress easily without XHR.
    // So we use a staged progress UX:
    // - quickly go to ~70% while request is in-flight
    // - on success jump to 100%
    // - on error reset / stop
    let timer: number | null = null;

    const startFakeProgress = () => {
      timer = window.setInterval(() => {
        setProgress((p) => {
          // climb until 70%, then wait for real completion
          const next = Math.min(70, p + 6);
          return next;
        });
      }, 250);
    };

    const stopFakeProgress = () => {
      if (timer) window.clearInterval(timer);
      timer = null;
    };

    const attemptUpload = async () => {
      const form = new FormData();
      form.append("file", file);

      const res = await fetch("/api/resume/upload", {
        method: "POST",
        body: form,
      });

      const data = (await res.json().catch(() => ({}))) as UploadResponse;
      return { res, data };
    };

    try {
      startFakeProgress();

      // 1) first attempt
      let { res, data } = await attemptUpload();

      // 2) if access expired -> refresh -> retry once
      if (res.status === 401) {
        stopFakeProgress();
        setProgress(10);

        const refreshed = await refreshAccessTokenIfNeeded();
        if (!refreshed) throw new Error("Session expired. Please login again.");

        startFakeProgress();
        ({ res, data } = await attemptUpload());
      }

      stopFakeProgress();

      if (!res.ok || !("resume" in data)) {
        const msg = "error" in data ? data.error : "Upload failed";
        throw new Error(msg);
      }

      // Success - now trigger parse on the backend
      setProgress(80);
      
      // Call parse to extract text and normalize JSON
      const parseRes = await fetch("/api/resume/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId: data.resume.id }),
      });

      if (!parseRes.ok) {
        const parseErr = await parseRes.json().catch(() => ({}));
        throw new Error(`Parse failed: ${parseErr.error || "Unknown error"}`);
      }

      setProgress(100);
      setAnalyzing(false);
      setUploadedUrl(data.resume.secureUrl);

      // optional: clear selected file after successful upload
      // setFile(null);
    } catch (e: any) {
      stopFakeProgress();
      setAnalyzing(false);
      setProgress(0);
      setError(e?.message || "Upload failed");
    }
  }, [file]);

  useEffect(() => {
    if (!analyzing && progress === 100) {
      setTimeout(() => {
        router.push("/myresumes");
      }, 500);
    }
  }, [analyzing, progress, router]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Uploader */}
      <div className="lg:col-span-2 space-y-6">
        <div
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          className={`rounded-xl border-2 border-dashed px-6 py-12 bg-white shadow-sm flex flex-col items-center justify-center text-center transition-colors ${
            dragOver ? "border-emerald-400 bg-emerald-50" : "border-slate-300"
          }`}
        >
          <div className="h-16 w-16 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
            <HiCloudUpload className="h-8 w-8 text-emerald-700" />
          </div>
          <p className="text-sm text-slate-700 font-medium">Drag & drop file here</p>
          <p className="text-xs text-slate-500">or</p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-3 inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#C5FF41] text-black text-sm font-medium shadow hover:bg-[#A8D22F]"
          >
            Browse Files
          </button>
          <p className="mt-2 text-xs text-slate-500">PDF, DOCX, TXT</p>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept=".pdf,.doc,.docx,.txt"
            onChange={(e) => onFilesSelected(e.target.files)}
          />

          {file && (
            <div className="mt-4 text-xs text-slate-600">
              Selected:{" "}
              <span className="font-medium text-black">{file.name}</span> ({formatBytes(file.size)})
            </div>
          )}

          {uploadedUrl && (
            <div className="mt-3 text-xs text-emerald-700">
              Uploaded.{" "}
              <a className="underline" href={uploadedUrl} target="_blank" rel="noreferrer">
                View file
              </a>
            </div>
          )}

          {error && <div className="mt-3 text-xs text-red-600">{error}</div>}
        </div>

        {/* Supported types */}
        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">Supported File Types</h3>
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center justify-center h-8 w-8 rounded-md border bg-slate-50">
              PDF
            </span>
            <span className="inline-flex items-center justify-center h-8 w-8 rounded-md border bg-slate-50">
              DOC
            </span>
            <span className="inline-flex items-center justify-center h-8 w-8 rounded-md border bg-slate-50">
              DOCX
            </span>
            <span className="inline-flex items-center justify-center h-8 w-8 rounded-md border bg-slate-50">
              TXT
            </span>
          </div>

          {/* Progress */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>{progress}%</span>
              <span>{analyzing ? "Uploading & Analyzing..." : "File Analysis Progress"}</span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-2 rounded-full bg-emerald-500 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* CTA */}
          <div className="mt-4">
            <button
              disabled={!file || analyzing}
              onClick={startAnalyze}
              className="w-full inline-flex items-center justify-center px-4 py-3 rounded-lg bg-[#C5FF41] text-black text-sm font-semibold shadow hover:bg-[#A8D22F] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {analyzing ? "Working..." : "Analyze & Create Profile"}
            </button>
          </div>
        </div>
      </div>

      {/* Tips sidebar */}
      <aside className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-800 mb-3">Tips for a Better Scan</h3>
        <ul className="space-y-2 text-sm">
          <li className="flex items-start gap-2">
            <HiCheckCircle className="h-4 w-4 text-emerald-600 mt-0.5" />
            <span>Use clean, updated file</span>
          </li>
          <li className="flex items-start gap-2">
            <HiCheckCircle className="h-4 w-4 text-emerald-600 mt-0.5" />
            <span>Ensure clear formatting</span>
          </li>
          <li className="flex items-start gap-2">
            <HiCheckCircle className="h-4 w-4 text-emerald-600 mt-0.5" />
            <span>Remove uncommon fonts</span>
          </li>
        </ul>
      </aside>
    </div>
  );
}