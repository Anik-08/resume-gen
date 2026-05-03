"use client";

import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ResumeData, SectionType, StyleConfig } from "../types";
import { TEMPLATES } from "./templates/index";
import { HiOutlineArrowUp, HiOutlineArrowDown, HiOutlineTrash, HiOutlinePencil } from "react-icons/hi";

interface InteractivePreviewProps {
  data: ResumeData;
  selectedTemplate: number;
  styleConfig: StyleConfig;
  onSectionClick: (section: SectionType, index?: number) => void;
  onMoveItem?: (section: string, index: number, direction: "up" | "down") => void;
  onDeleteItem?: (section: string, index: number) => void;
}

export default function InteractivePreview({
  data,
  selectedTemplate,
  styleConfig,
  onSectionClick,
  onMoveItem,
  onDeleteItem,
}: InteractivePreviewProps) {
  const printAreaRef = useRef<HTMLDivElement | null>(null);

  const selectedTemplateObj = TEMPLATES.find((t) => t.id === selectedTemplate) || TEMPLATES[0] || null;
  const TemplateComponent = selectedTemplateObj?.component ?? null;

  type OverlaySpec = {
    key: string;
    top: number;
    height: number;
    section: SectionType;
    idx?: number;
    hideMoveDelete?: boolean;
    isArray?: boolean;
    arrayLen?: number;
    label?: string;
  };

  const [measuredSpecs, setMeasuredSpecs] = useState<OverlaySpec[]>([]);

  const labels = useMemo(() => {
    return {
      exp: (i: number) => {
        const e = data.experience?.[i];
        const role = String(e?.role || "").trim();
        const company = String(e?.company || "").trim();
        if (role && company) return `Experience: ${role} — ${company}`;
        if (role) return `Experience: ${role}`;
        if (company) return `Experience: ${company}`;
        return `Experience ${i + 1}`;
      },
      edu: (i: number) => {
        const e = data.education?.[i];
        const degree = String(e?.degree || "").trim();
        const inst = String(e?.institution || "").trim();
        if (degree && inst) return `Education: ${degree} — ${inst}`;
        if (degree) return `Education: ${degree}`;
        if (inst) return `Education: ${inst}`;
        return `Education ${i + 1}`;
      },
      proj: (i: number) => {
        const p = data.projects?.[i];
        const name = String(p?.name || "").trim();
        return name ? `Project: ${name}` : `Project ${i + 1}`;
      },
    };
  }, [data.education, data.experience, data.projects]);

  useLayoutEffect(() => {
    function measure() {
      const container = printAreaRef.current;
      if (!container) return;
      const containerRect = container.getBoundingClientRect();
      const nodes = Array.from(container.querySelectorAll<HTMLElement>("[data-overlay-section]"));

      const isOverlaySpec = (value: OverlaySpec | null): value is OverlaySpec => value !== null;

      const next = (nodes
        .map((el, order) => {
          const rect = el.getBoundingClientRect();
          const top = rect.top - containerRect.top;
          const height = rect.height;
          if (!isFinite(top) || !isFinite(height) || height < 6) return null;

          const rawSection = String(el.dataset.overlaySection || "") as SectionType;
          const section: SectionType | null =
            rawSection === "profile" ||
            rawSection === "experience" ||
            rawSection === "education" ||
            rawSection === "skills" ||
            rawSection === "projects" ||
            rawSection === "certifications"
              ? rawSection
              : null;
          if (!section) return null;

          const idxStr = el.dataset.overlayIndex;
          const idx = idxStr !== undefined ? parseInt(idxStr, 10) : undefined;
          const isArray =
            section === "experience" || section === "education" || section === "projects" || section === "certifications";
          const arrayLen =
            section === "experience"
              ? data.experience.length
              : section === "education"
                ? data.education.length
                : section === "projects"
                  ? data.projects.length
                  : section === "certifications"
                    ? data.certifications.length
                    : undefined;

          const label =
            section === "profile"
              ? "Profile & Summary"
              : section === "skills"
                ? "Skills"
                : section === "experience" && typeof idx === "number"
                  ? labels.exp(idx)
                  : section === "education" && typeof idx === "number"
                    ? labels.edu(idx)
                    : section === "projects" && typeof idx === "number"
                      ? labels.proj(idx)
                      : section === "certifications" && typeof idx === "number"
                        ? "Certification"
                        : section;

          return {
            key: `${section}-${typeof idx === "number" ? idx : "single"}-${order}`,
            top: Math.max(0, top),
            height,
            section,
            idx: typeof idx === "number" && !Number.isNaN(idx) ? idx : undefined,
            hideMoveDelete: section === "profile" || section === "skills",
            isArray,
            arrayLen,
            label,
          } satisfies OverlaySpec;
        })
        .filter(isOverlaySpec) as OverlaySpec[])
        .sort((a, b) => a.top - b.top);

      setMeasuredSpecs(next);
    }

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
    // Re-measure when template, data, or typography changes.
  }, [data, selectedTemplate, styleConfig, labels]);

  if (!TemplateComponent) return null;

  const renderActionButtons = (section: SectionType, idx?: number, hideMoveDelete?: boolean, isArray?: boolean, arrayLen?: number) => {
    return (
      <div className="action-btns" style={{ display: "flex", gap: 6 }}>
        {!hideMoveDelete && isArray && onMoveItem && typeof idx === "number" && arrayLen !== undefined && (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); onMoveItem(section, idx, "up"); }}
              disabled={idx === 0}
              style={{ padding: 6, background: "#fff", color: "#64748b", border: "1px solid #e2e8f0", borderRadius: "50%", cursor: idx === 0 ? "not-allowed" : "pointer", opacity: idx === 0 ? 0.5 : 1, boxShadow: "0 2px 4px rgba(0,0,0,0.05)" }}
              title="Move Up"
            >
              <HiOutlineArrowUp size={16} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onMoveItem(section, idx, "down"); }}
              disabled={idx === arrayLen - 1}
              style={{ padding: 6, background: "#fff", color: "#64748b", border: "1px solid #e2e8f0", borderRadius: "50%", cursor: idx === arrayLen - 1 ? "not-allowed" : "pointer", opacity: idx === arrayLen - 1 ? 0.5 : 1, boxShadow: "0 2px 4px rgba(0,0,0,0.05)" }}
              title="Move Down"
            >
              <HiOutlineArrowDown size={16} />
            </button>
          </>
        )}
        {!hideMoveDelete && isArray && onDeleteItem && typeof idx === "number" && (
          <button
            onClick={(e) => { e.stopPropagation(); onDeleteItem(section, idx); }}
            style={{ padding: 6, background: "#fff", color: "#ef4444", border: "1px solid #fecaca", borderRadius: "50%", cursor: "pointer", boxShadow: "0 2px 4px rgba(0,0,0,0.05)" }}
            title="Delete Section"
          >
            <HiOutlineTrash size={16} />
          </button>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onSectionClick(section, idx); }}
          style={{ padding: 6, background: "#c5ff41", color: "#0f172a", border: "1px solid #a3e635", borderRadius: "50%", cursor: "pointer", boxShadow: "0 2px 4px rgba(0,0,0,0.05)" }}
          title="Edit Details"
        >
          <HiOutlinePencil size={16} />
        </button>
      </div>
    );
  };

  const createOverlay = (
    key: string,
    top: number,
    height: number,
    section: SectionType,
    idx?: number,
    hideMoveDelete?: boolean,
    isArray?: boolean,
    arrayLen?: number,
    label?: string
  ) => {
    return (
      <div
        key={key}
        className="section-overlay"
        style={{
          position: "absolute",
          top: `${top}px`,
          left: 0,
          right: 0,
          height: `${height}px`,
          cursor: "pointer",
          pointerEvents: "auto",
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "flex-start",
          padding: 8,
          gap: 4,
        }}
        title={`Click to edit ${label || section}`}
        onClick={(e) => {
          e.stopPropagation();
          onSectionClick(section, idx);
        }}
      >
        {renderActionButtons(section, idx, hideMoveDelete, isArray, arrayLen)}
      </div>
    );
  };

  return (
    <div
      className="print-full-width"
      style={{
        padding: "40px 40px 140px",
        background: "#ffffff",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <style>{`
        .section-overlay .action-btns {
          opacity: 0;
          transform: translateY(-4px);
          transition: all 0.2s ease-in-out;
        }
        .section-overlay:hover .action-btns {
          opacity: 1;
          transform: translateY(0);
        }
      `}</style>
      <div className="hide-on-print" style={{ fontSize: 12, color: "#94a3b8", marginBottom: 12, textAlign: "center" }}>
        💡 Hover & click on any section to edit, reorder, or delete
      </div>

      <div
        className="print-full-width resume-print-area"
        ref={printAreaRef}
        style={{
          background: "#fff",
          borderRadius: 4,
          boxShadow: "0 0 0 1px #e2e8f0, 0 10px 40px -10px rgba(0,0,0,0.1)",
          padding: 0,
          maxWidth: 850,
          width: "100%",
          position: "relative",
          overflow: "hidden"
        }}
      >
        {/* OVERLAY FOR CLICKABLE SECTIONS */}
        <div
          className="hide-on-print"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            pointerEvents: "none",
            zIndex: 100,
          }}
        >
          {measuredSpecs.map((spec) =>
            createOverlay(
              spec.key,
              spec.top,
              spec.height,
              spec.section,
              spec.idx,
              spec.hideMoveDelete,
              spec.isArray,
              spec.arrayLen,
              spec.label
            )
          )}
        </div>

        <TemplateComponent data={data} styleConfig={styleConfig} />
      </div>
    </div>
  );
}
