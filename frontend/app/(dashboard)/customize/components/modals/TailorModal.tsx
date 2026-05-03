import React, { useState } from "react";
import { ResumeData } from "../../types";

interface TailorModalProps {
  isOpen: boolean;
  resumeId: string;
  data: ResumeData;
  onClose: () => void;
  // onApply receives the raw AI tailoredJson (templateResumeJson format); parent maps it
  onApply: (tailoredJson: unknown) => void;
}

export default function TailorModal({ isOpen, resumeId, data, onClose, onApply }: TailorModalProps) {
  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [tailored, setTailored] = useState<unknown | null>(null);
  const [changeLog, setChangeLog] = useState<{ field: string; reason: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleTailor = async () => {
    if (!jobDescription.trim()) {
      setError("Please paste a job description.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/resume/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeId,
          jobDescription,
          resumeData: data,
          tailoringMode: "targeted",
          allowedSections: ["summary", "experience.bullets", "projects.bullets", "skills"],
        }),
      });
      const resData = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(resData?.error || "AI Tailoring failed.");
      
      setTailored(resData.tailoredJson);
      setChangeLog(resData.changeLog || []);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to tailor.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (tailored) {
      onApply(tailored);
      onClose();
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#fff", width: "90%", maxWidth: 600, borderRadius: 12, padding: 24, maxHeight: "90vh", overflowY: "auto", color: "#000" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>✨ AI Tailor</h2>
          <button onClick={onClose} style={{ background: "transparent", border: "none", fontSize: 24, cursor: "pointer", color: "#64748b" }}>&times;</button>
        </div>

        {!tailored ? (
          <>
            <p style={{ fontSize: 14, color: "#475569", marginBottom: 16, lineHeight: 1.5 }}>
              Paste the Job Description below. We&apos;ll use AI to re-order your bullets, adjust the summary, and highlight matching skills.
            </p>
            <textarea
              style={{ width: "100%", height: 200, padding: 12, borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 13, resize: "vertical", fontFamily: "inherit" }}
              placeholder="Paste Job Description here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />
            {error && <div style={{ color: "#ef4444", fontSize: 12, marginTop: 8 }}>{error}</div>}
            <div style={{ marginTop: 24, display: "flex", justifyContent: "flex-end", gap: 12 }}>
              <button 
                onClick={onClose} 
                style={{ padding: "8px 16px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13 }}
              >
                Cancel
              </button>
              <button 
                onClick={handleTailor} 
                disabled={loading}
                style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#c5ff41", fontWeight: "bold", cursor: loading ? "not-allowed" : "pointer", fontSize: 13 }}
              >
                {loading ? "Analyzing..." : "Tailor Resume"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{ background: "#f0fdf4", padding: 16, borderRadius: 8, border: "1px solid #bbf7d0", marginBottom: 16 }}>
              <h3 style={{ margin: "0 0 12px 0", fontSize: 16, color: "#166534" }}>Tailoring Complete!</h3>
              <p style={{ fontSize: 13, color: "#15803d", marginBottom: 12, lineHeight: 1.5 }}>
                We&apos;ve customized your resume against the Job Description. Here are the key changes made:
              </p>
              <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: "#15803d", lineHeight: 1.6 }}>
                {changeLog.map((log, i) => (
                  <li key={i} style={{ marginBottom: 6 }}>
                    <strong style={{ textTransform: "capitalize" }}>{log.field}:</strong> {log.reason}
                  </li>
                ))}
              </ul>
            </div>
            <div style={{ marginTop: 24, display: "flex", justifyContent: "flex-end", gap: 12 }}>
              <button 
                onClick={() => setTailored(null)} 
                style={{ padding: "8px 16px", borderRadius: 6, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13 }}
              >
                Discard & Retry
              </button>
              <button 
                onClick={handleApply} 
                style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#c5ff41", fontWeight: "bold", cursor: "pointer", fontSize: 13 }}
              >
                Apply Changes
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
