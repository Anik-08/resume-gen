import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ResumeData, SectionType, StyleConfig } from "../types";
import { TEMPLATES } from "./templates/index";
import {
  HiOutlineTemplate,
  HiOutlineColorSwatch,
  HiOutlineViewGridAdd,
  HiOutlineCheckCircle,
  HiOutlineSparkles,
} from "react-icons/hi";

interface SidebarLeftProps {
  selectedTemplate: number;
  onTemplateSelect: (id: number) => void;
  onSectionClick: (section: SectionType, index?: number) => void;
  styleConfig: StyleConfig;
  onStyleChange: (updates: Partial<StyleConfig>) => void;
  atsScore?: number | null;
  originalAtsScore?: number | null;
  currentData: ResumeData;
  resumeId?: string | null;
}

export default function SidebarLeft({
  selectedTemplate,
  onTemplateSelect,
  onSectionClick,
  styleConfig,
  onStyleChange,
  atsScore,
  originalAtsScore,
  currentData,
  resumeId,
}: SidebarLeftProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"templates" | "design" | "sections" | null>("templates");
  const [expPick, setExpPick] = useState<string>("0");
  const [eduPick, setEduPick] = useState<string>("0");
  const [projPick, setProjPick] = useState<string>("0");
  const presetFontSizes = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 18.5, 20, 22, 24, 26, 28, 32, 36, 40, 44];
  const railWidth = 72;
  const dashboardSidebarWidth = 256;
  const workspaceLeft = dashboardSidebarWidth + railWidth;

  return (
    <>
      {activeTab ? (
        <div
          className="hide-on-print"
          style={{
            position: "fixed",
            top: 0,
            bottom: 0,
            left: workspaceLeft,
            right: 0,
            // Above resume preview; below rail/panel
            zIndex: 499,
            background: "transparent",
          }}
        />
      ) : null}

      <div
        className="hide-on-print"
        style={{
          position: "fixed",
          top: 0,
          left: dashboardSidebarWidth,
          height: "100vh",
          width: railWidth,
          background: "#f8fafc",
          borderRight: "1px solid #e2e8f0",
          // Must be above InteractivePreview overlays (uses zIndex ~100)
          zIndex: 500,
          display: "flex",
        }}
      >
       {/* Icon Rail */}
       <div style={{ width: railWidth, display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 22, gap: 18 }}>
           <button
             title="Templates"
             onClick={() => setActiveTab(activeTab === "templates" ? null : "templates")}
             style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, background: "transparent", border: "none", cursor: "pointer", color: activeTab === "templates" ? "#0f172a" : "#64748b" }}
           >
             <div style={{ padding: 10, background: activeTab === "templates" ? "#dbeafe" : "transparent", borderRadius: 12 }}>
                <HiOutlineTemplate size={28} color={activeTab === "templates" ? "#2563eb" : "#475569"} />
             </div>
           </button>

           <button
             title="Design"
             onClick={() => setActiveTab(activeTab === "design" ? null : "design")}
             style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, background: "transparent", border: "none", cursor: "pointer", color: activeTab === "design" ? "#0f172a" : "#64748b" }}
           >
             <div style={{ padding: 10, background: activeTab === "design" ? "#dbeafe" : "transparent", borderRadius: 12 }}>
               <HiOutlineColorSwatch size={28} color={activeTab === "design" ? "#2563eb" : "#475569"} />
             </div>
           </button>

           <button
             title="Sections"
             onClick={() => setActiveTab(activeTab === "sections" ? null : "sections")}
             style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, background: "transparent", border: "none", cursor: "pointer", color: activeTab === "sections" ? "#0f172a" : "#64748b" }}
           >
             <div style={{ padding: 10, background: activeTab === "sections" ? "#dbeafe" : "transparent", borderRadius: 12 }}>
               <HiOutlineViewGridAdd size={28} color={activeTab === "sections" ? "#2563eb" : "#475569"} />
             </div>
           </button>

           <button
             title="ATS Tools"
             onClick={() => {
               const url = resumeId
                 ? `/ats-tools?resumeId=${encodeURIComponent(resumeId)}`
                 : "/ats-tools";
               router.push(url);
             }}
             style={{
               display: "flex",
               flexDirection: "column",
               alignItems: "center",
               gap: 10,
               background: "transparent",
               border: "none",
               cursor: "pointer",
               color: "#64748b",
             }}
           >
             <div style={{ padding: 10, background: "transparent", borderRadius: 12 }}>
               <HiOutlineSparkles size={28} color="#475569" />
             </div>
           </button>

           <button
             title="Spellcheck"
             onClick={() => alert("Spellcheck available soon.")}
             style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, background: "transparent", border: "none", cursor: "pointer", color: "#64748b", marginTop: "auto", marginBottom: 22 }}
           >
             <div style={{ padding: 10, background: "transparent", borderRadius: 12 }}>
               <HiOutlineCheckCircle size={28} color="#475569" />
             </div>
           </button>
       </div>

       {/* Panel Content */}
       {activeTab && (
       <div
         style={{
           position: "absolute",
           left: railWidth,
           top: 0,
           bottom: 0,
           width: 420,
          maxWidth: `calc(100vw - ${dashboardSidebarWidth + railWidth}px)`,
           padding: "28px 24px",
           overflowY: "auto",
           overflowX: "hidden",
           background: "#fff",
           boxShadow: "12px 0 40px rgba(0,0,0,0.08)",
           borderRight: "1px solid #e2e8f0",
          boxSizing: "border-box",
           zIndex: 501,
         }}
       >
         <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
           <h2 style={{ margin: 0, fontSize: 22, fontWeight: "800", color: "#0f172a", letterSpacing: "-0.5px" }}>
             {activeTab === "design" ? "Design" : activeTab === "sections" ? "Sections" : "Templates"}
           </h2>
           <button onClick={() => setActiveTab(null)} style={{ background: "transparent", border: "none", fontSize: 28, cursor: "pointer", color: "#94a3b8", lineHeight: 1 }}>&times;</button>
         </div>

         {activeTab === "templates" && (
           <>
             {(atsScore !== undefined && atsScore !== null) || (originalAtsScore !== undefined && originalAtsScore !== null) ? (
                <div style={{ width: "100%", marginBottom: 20, padding: 12, borderRadius: 8, border: "1px solid #bfdbfe", background: "#eff6ff", color: "#1e3a8a", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                   <span style={{ fontWeight: "700", fontSize: 12 }}>ATS Score</span>
                   <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                     {atsScore !== null && atsScore !== undefined && (
                       <div style={{ textAlign: "center" }}>
                         <div style={{ fontSize: 9, fontWeight: "600", color: "#3b82f6", textTransform: "uppercase" }}>Edited</div>
                         <div style={{ fontWeight: "900", fontSize: 15 }}>{atsScore}%</div>
                       </div>
                     )}
                     {originalAtsScore !== null && originalAtsScore !== undefined && (
                       <div style={{ textAlign: "center" }}>
                         <div style={{ fontSize: 9, fontWeight: "600", color: "#64748b", textTransform: "uppercase" }}>Original</div>
                         <div style={{ fontWeight: "900", fontSize: 15, color: "#64748b" }}>{originalAtsScore}%</div>
                       </div>
                     )}
                   </div>
                </div>
             ) : null}
             <div style={{ fontSize: 14, fontWeight: "700", color: "#0f172a", marginBottom: 16 }}>All templates</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, width: "100%", minWidth: 0 }}>
               {TEMPLATES.map((t) => {
                 const TemplateComponent = t.component;
                 return (
                   <div
                     key={t.id}
                     onClick={() => onTemplateSelect(t.id)}
                     style={{
                      padding: 12,
                       border: selectedTemplate === t.id ? "2px solid #2563eb" : "1px solid #e2e8f0",
                       borderRadius: 12,
                       background: selectedTemplate === t.id ? "#f8fafc" : "#fff",
                       cursor: "pointer",
                       display: "flex",
                       flexDirection: "column",
                      gap: 8,
                       transition: "all 0.2s",
                       boxShadow: selectedTemplate === t.id ? "0 4px 12px rgba(37, 99, 235, 0.1)" : "none",
                      minWidth: 0,
                      userSelect: "none",
                     }}
                   >
                     <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                       <div style={{ minWidth: 0 }}>
                         <div style={{ fontWeight: "800", fontSize: 14, color: "#0f172a" }}>{t.name}</div>
                         <div style={{ fontSize: 13, color: "#64748b", overflowWrap: "anywhere" }}>{t.description}</div>
                       </div>
                       <div style={{ fontSize: 12, fontWeight: 800, color: "#0f172a" }}>{t.atsScore}%</div>
                     </div>

                     <ResumeThumb>
                       <TemplateComponent data={currentData} styleConfig={styleConfig} />
                     </ResumeThumb>
                   </div>
                 );
               })}
             </div>
           </>
         )}

         {activeTab === "design" && (
           <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
              {/* Colors */}
              <div>
                <div style={{ fontSize: 14, fontWeight: "700", color: "#0f172a", marginBottom: 16 }}>Theme Color</div>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {["#0f172a", "#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#6366f1", "#d946ef", "#ec4899"].map((c) => (
                    <button key={c} onClick={() => onStyleChange({ primaryColor: c })} style={{ width: 34, height: 34, borderRadius: "50%", background: c, border: styleConfig.primaryColor === c ? "2px solid #fff" : "none", outline: styleConfig.primaryColor === c ? "2px solid #2563eb" : "none", cursor: "pointer", boxShadow: "0 2px 4px rgba(0,0,0,0.1)" }} />
                  ))}
                </div>
              </div>
              {/* Fonts */}
              <div>
                <div style={{ fontSize: 14, fontWeight: "700", color: "#0f172a", marginBottom: 16 }}>Font Family</div>
                <select value={styleConfig.fontFamily} onChange={(e) => onStyleChange({ fontFamily: e.target.value })} style={{ width: "100%", padding: 14, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 14, color: "#0f172a", fontWeight: "500", cursor: "pointer", outline: "none" }}>
                  <option value="Inter, sans-serif">Inter</option>
                  <option value="Georgia, serif">Georgia</option>
                  <option value="Courier New, monospace">Courier New</option>
                  <option value="Arial, sans-serif">Arial</option>
                  <option value="'Times New Roman', Times, serif">Times New Roman</option>
                </select>
              </div>
              {/* Spacing */}
              <div>
                 <div style={{ fontSize: 14, fontWeight: "700", color: "#0f172a", marginBottom: 16 }}>Spacing</div>
                 <div style={{ display: "flex", gap: 8 }}>
                  {(["compact", "normal", "relaxed"] as const).map((s) => (
                    <button key={s} onClick={() => onStyleChange({ spacing: s })} style={{ flex: 1, padding: "10px 0", fontSize: 13, textTransform: "capitalize", background: styleConfig.spacing === s ? "#eff6ff" : "#f8fafc", color: styleConfig.spacing === s ? "#1d4ed8" : "#475569", border: styleConfig.spacing === s ? "2px solid #60a5fa" : "1px solid #e2e8f0", borderRadius: 8, cursor: "pointer", fontWeight: "700" }}>{s}</button>
                  ))}
                 </div>
               </div>
              {/* Typography / Font Sizes */}
              <div>
                <div style={{ fontSize: 14, fontWeight: "700", color: "#0f172a", marginBottom: 16, marginTop: 16 }}>Typography Sizes (pt)</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {[
                    { label: "Name", key: "nameSize" as const, min: 16, max: 44, step: 0.5, default: 32 },
                    { label: "Section Headings", key: "headingSize" as const, min: 12, max: 28, step: 0.5, default: 18.5 },
                    { label: "Sub-headings", key: "subHeadingSize" as const, min: 10, max: 24, step: 0.5, default: 15 },
                    { label: "Body Text", key: "bodySize" as const, min: 9, max: 18, step: 0.5, default: 13 },
                  ].map((field) => (
                    <div key={field.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label style={{ fontSize: 13, color: "#475569", fontWeight: "600" }}>{field.label}</label>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {(() => {
                          const current = styleConfig.typography?.[field.key] ?? field.default;
                          const filtered = presetFontSizes.filter((s) => s >= field.min && s <= field.max);
                          const currentStr = String(current);
                          const hasCurrent = filtered.some((s) => String(s) === currentStr);
                          const datalistId = `font-size-${field.key}`;

                          return (
                            <>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          list={datalistId}
                          value={current}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const val = parseFloat(raw);
                            if (Number.isNaN(val)) return;
                            const clamped = Math.min(field.max, Math.max(field.min, val));
                            onStyleChange({
                              typography: {
                                ...(styleConfig.typography || {
                                  nameSize: 32,
                                  headingSize: 18.5,
                                  subHeadingSize: 15,
                                  bodySize: 13,
                                }),
                                [field.key]: clamped,
                              },
                            });
                          }}
                          style={{
                            width: 70,
                            padding: "10px 10px",
                            background: "#fff",
                            border: "1px solid #e2e8f0",
                            borderRadius: 8,
                            fontSize: 14,
                            color: "#0f172a",
                            fontWeight: 700,
                            outline: "none",
                          }}
                        />

                        <datalist id={datalistId}>
                          {hasCurrent ? null : <option value={currentStr} />}
                          {filtered.map((s) => (
                            <option key={s} value={String(s)} />
                          ))}
                        </datalist>
                        <span style={{ fontSize: 12, fontWeight: 800, color: "#64748b" }}>pt</span>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
           </div>
         )}

         {activeTab === "sections" && (
           <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
             <button
               onClick={() => onSectionClick("profile")}
               style={{
                 padding: 16,
                 fontSize: 14,
                 fontWeight: "700",
                 background: "#f8fafc",
                 color: "#0f172a",
                 border: "1px solid #e2e8f0",
                 borderRadius: 10,
                 cursor: "pointer",
                 textAlign: "left",
                 transition: "all 0.2s",
               }}
               onMouseEnter={(e) => {
                 e.currentTarget.style.border = "1px solid #94a3b8";
               }}
               onMouseLeave={(e) => {
                 e.currentTarget.style.border = "1px solid #e2e8f0";
               }}
             >
               👤 Profile & Statement
             </button>

             {/* Experience dropdown */}
             <div style={{ padding: 16, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10 }}>
               <div style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", marginBottom: 10 }}>💼 Professional Experience</div>
               <select
                 value={currentData.experience?.length ? expPick : ""}
                 onChange={(e) => {
                   const v = e.target.value;
                   setExpPick(v);
                   if (v === "") return;
                   onSectionClick("experience", parseInt(v, 10));
                 }}
                 style={{ width: "100%", padding: 12, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 14, color: "#0f172a", fontWeight: 600, cursor: "pointer", outline: "none" }}
               >
                 {currentData.experience?.length ? null : (
                   <option value="" disabled>
                     Select…
                   </option>
                 )}
                 {(currentData.experience ?? []).map((exp, idx) => {
                   const role = String(exp.role || "").trim();
                   const company = String(exp.company || "").trim();
                   const label = role && company ? `${role} — ${company}` : role ? role : company ? company : `Experience ${idx + 1}`;
                   return (
                     <option key={idx} value={String(idx)}>
                       {label}
                     </option>
                   );
                 })}
                 <option value={String((currentData.experience ?? []).length)}>+ Add new experience</option>
               </select>
             </div>

             {/* Education dropdown */}
             <div style={{ padding: 16, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10 }}>
               <div style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", marginBottom: 10 }}>🎓 Education History</div>
               <select
                 value={currentData.education?.length ? eduPick : ""}
                 onChange={(e) => {
                   const v = e.target.value;
                   setEduPick(v);
                   if (v === "") return;
                   onSectionClick("education", parseInt(v, 10));
                 }}
                 style={{ width: "100%", padding: 12, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 14, color: "#0f172a", fontWeight: 600, cursor: "pointer", outline: "none" }}
               >
                 {currentData.education?.length ? null : (
                   <option value="" disabled>
                     Select…
                   </option>
                 )}
                 {(currentData.education ?? []).map((edu, idx) => {
                   const degree = String(edu.degree || "").trim();
                   const inst = String(edu.institution || "").trim();
                   const label = degree && inst ? `${degree} — ${inst}` : degree ? degree : inst ? inst : `Education ${idx + 1}`;
                   return (
                     <option key={idx} value={String(idx)}>
                       {label}
                     </option>
                   );
                 })}
                 <option value={String((currentData.education ?? []).length)}>+ Add new education</option>
               </select>
             </div>

             {/* Projects dropdown */}
             <div style={{ padding: 16, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10 }}>
               <div style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", marginBottom: 10 }}>📁 Projects</div>
               <select
                 value={currentData.projects?.length ? projPick : ""}
                 onChange={(e) => {
                   const v = e.target.value;
                   setProjPick(v);
                   if (v === "") return;
                   onSectionClick("projects", parseInt(v, 10));
                 }}
                 style={{ width: "100%", padding: 12, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 14, color: "#0f172a", fontWeight: 600, cursor: "pointer", outline: "none" }}
               >
                 {currentData.projects?.length ? null : (
                   <option value="" disabled>
                     Select…
                   </option>
                 )}
                 {(currentData.projects ?? []).map((proj, idx) => {
                   const name = String(proj.name || "").trim();
                   const label = name || `Project ${idx + 1}`;
                   return (
                     <option key={idx} value={String(idx)}>
                       {label}
                     </option>
                   );
                 })}
                 <option value={String((currentData.projects ?? []).length)}>+ Add new project</option>
               </select>
             </div>

             <button
               onClick={() => onSectionClick("skills")}
               style={{
                 padding: 16,
                 fontSize: 14,
                 fontWeight: "700",
                 background: "#f8fafc",
                 color: "#0f172a",
                 border: "1px solid #e2e8f0",
                 borderRadius: 10,
                 cursor: "pointer",
                 textAlign: "left",
                 transition: "all 0.2s",
               }}
               onMouseEnter={(e) => {
                 e.currentTarget.style.border = "1px solid #94a3b8";
               }}
               onMouseLeave={(e) => {
                 e.currentTarget.style.border = "1px solid #e2e8f0";
               }}
             >
               🛠 Skills & Tools
             </button>

             <button
               onClick={() => onSectionClick("certifications")}
               style={{
                 padding: 16,
                 fontSize: 14,
                 fontWeight: "700",
                 background: "#f8fafc",
                 color: "#0f172a",
                 border: "1px solid #e2e8f0",
                 borderRadius: 10,
                 cursor: "pointer",
                 textAlign: "left",
                 transition: "all 0.2s",
               }}
               onMouseEnter={(e) => {
                 e.currentTarget.style.border = "1px solid #94a3b8";
               }}
               onMouseLeave={(e) => {
                 e.currentTarget.style.border = "1px solid #e2e8f0";
               }}
             >
               🏅 Certifications
             </button>
           </div>
         )}
       </div>
       )}
      </div>
    </>
  );
}

function ResumeThumb({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        height: 150,
        background: "#fff",
        border: "1px solid #e2e8f0",
        borderRadius: 10,
        overflow: "hidden",
        boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
        position: "relative",
        userSelect: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 850,
          height: 1100,
          transform: "scale(0.14)",
          transformOrigin: "top left",
          pointerEvents: "none",
        }}
      >
        {children}
      </div>
    </div>
  );
}
